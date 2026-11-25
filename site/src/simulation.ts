import { speedAt } from "./curve.ts";
import type { CurvePoint } from "./curve.ts";

export type Mode = "automatic" | "manual" | "curve" | "fullBlast";

export interface Configuration {
  mode: Mode;
  manualRPM: number;
  curve: CurvePoint[];
}

/** What the page lets you change about the simulated Mac. */
export interface Conditions {
  workload: "light" | "normal" | "stress";
  isPluggedIn: boolean;
}

/** The speed range a 14-inch MacBook Pro with an M4 Pro reports for its fans. */
export const fanRange = { min: 2317, max: 7826 } as const;

const macOSCurve: CurvePoint[] = [
  { id: 0, temperature: 45, speed: 0 },
  { id: 1, temperature: 64, speed: 0 },
  { id: 2, temperature: 90, speed: 0.22 },
  { id: 3, temperature: 110, speed: 0.85 },
];

const macOSFansStopBelowCelsius = 60;
const macOSLagSeconds = { rising: 8, falling: 20 };

const curveHold = {
  deadbandRPM: 250,
  slowDownAfterSeconds: 20,
  stopMarginCelsius: 3,
};

const ambientCelsius = 25;
const heatCapacityJoulesPerCelsius = 10;
const shedWattsPerCelsius = { passive: 0.23, fansAtFullSpeed: 0.66 };
const throttleAboveCelsius = 100;
const workloadWatts = { light: 4, idle: 5, burst: 28, stress: 45 };

const charging = {
  adapterWatts: 70,
  maxWatts: 60,
  taperAboveLevel: 0.8,
  capacityJoules: 36_000,
};

const fanSpinUpRPM = 600;
const fanStallRPM = 900;

interface CurveHold {
  rpm: number;
  curve: CurvePoint[];
  lowerFor: number | null;
}

interface Machine {
  cpu: number;
  gpu: number;
  ssd: number;
  battery: number;
  powerSupply: number;
  watts: number;
  batteryLevel: number;
  chargingWatts: number;
  smoothedTemperature: number;
  macOSTemperature: number;
  fans: [number, number];
  curveHold: CurveHold | null;
  isUnderLoad: boolean;
  phaseSecondsLeft: number;
}

export const initialMachine: Machine = {
  cpu: 47,
  gpu: 46,
  ssd: 35,
  battery: 32,
  powerSupply: 42,
  watts: 9,
  batteryLevel: 0.7,
  chargingWatts: 0,
  smoothedTemperature: 47,
  macOSTemperature: 47,
  fans: [0, 0],
  curveHold: null,
  isUnderLoad: false,
  phaseSecondsLeft: 8,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const random = (min: number, max: number) => min + Math.random() * (max - min);

const approach = (value: number, target: number, tau: number, dt: number) =>
  value + (target - value) * (1 - Math.exp(-dt / tau));

const rpmFor = (fraction: number) =>
  fanRange.min + fraction * (fanRange.max - fanRange.min);

/** Curve mode's speed for a temperature, as the app computes it: 0% stops the fans. */
export const curveRPM = (curve: CurvePoint[], celsius: number) => {
  const fraction = speedAt(curve, celsius);

  return fraction === 0
    ? 0
    : clamp(Math.round(rpmFor(fraction) / 50) * 50, fanRange.min, fanRange.max);
};

const fanTargets = {
  automatic: (machine) => {
    const fraction = speedAt(macOSCurve, machine.macOSTemperature);

    if (fraction > 0) {
      return rpmFor(fraction);
    }

    const keepsSpinning =
      machine.fans[0] > 0 &&
      machine.macOSTemperature > macOSFansStopBelowCelsius;

    return keepsSpinning ? fanRange.min : 0;
  },
  manual: (_machine, configuration) =>
    configuration.manualRPM < fanRange.min
      ? 0
      : clamp(configuration.manualRPM, fanRange.min, fanRange.max),
  curve: (machine, configuration) =>
    machine.curveHold?.rpm ??
    curveRPM(configuration.curve, machine.smoothedTemperature),
  fullBlast: () => fanRange.max,
} satisfies Record<
  Mode,
  (machine: Machine, configuration: Configuration) => number
>;

const holdCurveSpeed = (
  held: CurveHold | null,
  curve: CurvePoint[],
  celsius: number,
  dt: number
) => {
  const target = curveRPM(curve, celsius);

  if (!held || held.curve !== curve) {
    return { rpm: target, curve, lowerFor: null };
  }

  const keepsRunning =
    held.rpm > 0 &&
    target === 0 &&
    speedAt(curve, celsius + curveHold.stopMarginCelsius) > 0;

  const wanted = keepsRunning ? fanRange.min : target;
  const change = wanted - held.rpm;

  const reachesLimit =
    change > 0 ? wanted >= fanRange.max : wanted <= fanRange.min;

  const waiting =
    change < 0 && held.lowerFor !== null ? held.lowerFor + dt : null;

  if (
    Math.abs(change) < curveHold.deadbandRPM &&
    !(change !== 0 && reachesLimit)
  ) {
    return { ...held, lowerFor: waiting };
  }

  if (change > 0) {
    return { rpm: wanted, curve, lowerFor: null };
  }

  const lowerFor = held.lowerFor === null ? 0 : held.lowerFor + dt;

  return lowerFor >= curveHold.slowDownAfterSeconds
    ? { rpm: wanted, curve, lowerFor: null }
    : { ...held, lowerFor };
};

const spinTowards = (rpm: number, target: number, dt: number) => {
  if (target === 0) {
    const slowed = approach(rpm, 0, 1.5, dt);

    return slowed < fanStallRPM ? 0 : slowed;
  }

  return (
    approach(rpm === 0 ? fanSpinUpRPM : rpm, target, 1.2, dt) + random(-12, 12)
  );
};

/**
 * Advances the simulated Mac by `dt` seconds. Its temperature follows a heat balance: the
 * workload puts heat in, and the chassis and spinning fans shed it in proportion to how far the
 * chip is above room temperature. Past 100 °C the chip throttles, as Apple silicon does.
 */
export const step = (
  machine: Machine,
  configuration: Configuration,
  conditions: Conditions,
  dt: number
) => {
  let { isUnderLoad, phaseSecondsLeft } = machine;

  phaseSecondsLeft -= dt;

  if (phaseSecondsLeft <= 0) {
    isUnderLoad = !isUnderLoad;

    phaseSecondsLeft = isUnderLoad ? random(9, 15) : random(15, 25);
  }

  const burstWatts = isUnderLoad ? workloadWatts.burst : workloadWatts.idle;

  const watts = {
    light: workloadWatts.light,
    normal: burstWatts,
    stress: workloadWatts.stress,
  }[conditions.workload];

  const airflow = (machine.fans[0] + machine.fans[1]) / 2 / fanRange.max;

  const shedding =
    shedWattsPerCelsius.passive + shedWattsPerCelsius.fansAtFullSpeed * airflow;

  const throttle = clamp(1 - (machine.cpu - throttleAboveCelsius) / 10, 0.4, 1);
  const balance = ambientCelsius + (watts * throttle) / shedding;

  const cpu =
    approach(
      machine.cpu,
      balance,
      heatCapacityJoulesPerCelsius / shedding,
      dt
    ) + random(-0.5, 0.5);

  const weightPerTwoSeconds = cpu > machine.smoothedTemperature ? 0.5 : 0.15;

  const smoothedTemperature =
    machine.smoothedTemperature +
    (cpu - machine.smoothedTemperature) *
      (1 - (1 - weightPerTwoSeconds) ** (dt / 2));

  const lagSeconds =
    cpu > machine.macOSTemperature
      ? macOSLagSeconds.rising
      : macOSLagSeconds.falling;

  const macOSTemperature = approach(
    machine.macOSTemperature,
    cpu,
    lagSeconds,
    dt
  );

  const heldSpeed =
    configuration.mode === "curve"
      ? holdCurveSpeed(
          machine.curveHold,
          configuration.curve,
          smoothedTemperature,
          dt
        )
      : null;

  const target = fanTargets[configuration.mode](
    {
      ...machine,
      smoothedTemperature,
      macOSTemperature,
      curveHold: heldSpeed,
    },
    configuration
  );

  const systemWatts =
    approach(machine.watts, 5 + watts * throttle + airflow * 3, 2, dt) +
    random(-0.3, 0.3);

  const taper = clamp(
    (1 - machine.batteryLevel) / (1 - charging.taperAboveLevel),
    0.05,
    1
  );

  const chargingWatts =
    conditions.isPluggedIn && machine.batteryLevel < 1
      ? clamp(charging.adapterWatts - systemWatts, 0, charging.maxWatts * taper)
      : 0;

  const batteryDelta =
    ((conditions.isPluggedIn ? chargingWatts : -systemWatts) * dt) /
    charging.capacityJoules;

  return {
    cpu,
    gpu: approach(machine.gpu, cpu - 1.5 + random(-1, 1), 5, dt),
    ssd: approach(machine.ssd, 34 + (cpu - 45) * 0.15, 20, dt),
    battery: approach(machine.battery, 32 + (cpu - 45) * 0.05, 40, dt),
    powerSupply: approach(machine.powerSupply, 41 + (cpu - 45) * 0.1, 15, dt),
    watts: systemWatts,
    batteryLevel: clamp(machine.batteryLevel + batteryDelta, 0, 1),
    chargingWatts,
    smoothedTemperature,
    macOSTemperature,
    fans: [
      spinTowards(machine.fans[0], target, dt),
      spinTowards(machine.fans[1], target, dt),
    ],
    curveHold: heldSpeed,
    isUnderLoad,
    phaseSecondsLeft,
  } satisfies Machine;
};

/** macOS reports thermal pressure once the chip stays past about 100 °C, not for a passing spike. */
export const isUnderThermalPressure = (machine: Machine) => machine.cpu > 102;
