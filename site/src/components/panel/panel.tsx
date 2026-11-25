import type { JSX } from "@solidjs/web";
import { createSignal, onSettled, Show } from "solid-js";

import { defaultPoints } from "../../curve.ts";
import {
  initialMachine,
  isUnderThermalPressure,
  step,
} from "../../simulation.ts";
import type { Conditions, Configuration } from "../../simulation.ts";
import { CurveEditor, ModePicker, SpeedSlider } from "./controls.tsx";
import {
  FanRow,
  PowerFlowRow,
  TemperatureRow,
  ThermalPressureRow,
} from "./rows.tsx";
import { Symbol } from "./symbol.tsx";

const initialConfiguration: Configuration = {
  mode: "curve",
  manualRPM: 3900,
  curve: defaultPoints,
};

const tickMilliseconds = 2000;
const longestStepSeconds = 2;

const onlyDraftModeSettings = (
  applied: Configuration,
  draft: Configuration
) => ({
  mode: draft.mode,
  manualRPM: draft.mode === "manual" ? draft.manualRPM : applied.manualRPM,
  curve: draft.mode === "curve" ? draft.curve : applied.curve,
});

const isSame = (a: Configuration, b: Configuration) =>
  a.mode === b.mode &&
  a.manualRPM === b.manualRPM &&
  JSON.stringify(a.curve) === JSON.stringify(b.curve);

interface FooterButtonProps {
  label: string;
  class?: string;
  children: JSX.Element;
}

const FooterButton = (props: FooterButtonProps) => (
  <span
    title={props.label}
    class={[
      "flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]",
      props.class,
    ]}
  >
    {props.children}
  </span>
);

interface PanelProps {
  conditions: Conditions;
}

/** The menu bar panel, running against a simulated Mac. */
export const Panel = (props: PanelProps) => {
  const [applied, setApplied] = createSignal(initialConfiguration);
  const [draft, setDraft] = createSignal(initialConfiguration);
  const [machine, setMachine] = createSignal(initialMachine);

  const pendingConfiguration = () => onlyDraftModeSettings(applied(), draft());

  const hasChanges = () => !isSame(pendingConfiguration(), applied());

  onSettled(() => {
    let last = performance.now();

    const timer = setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, longestStepSeconds);

      last = now;

      if (!document.hidden) {
        setMachine((current) => step(current, applied(), props.conditions, dt));
      }
    }, tickMilliseconds);

    return () => clearInterval(timer);
  });

  const apply = () => {
    const configuration = pendingConfiguration();

    setApplied(configuration);

    setDraft(configuration);
  };

  return (
    <div class="w-[340px] space-y-3.5 rounded-[22px] border border-white/12 bg-[#2a2a2a]/85 bg-linear-to-b from-white/[0.05] via-transparent to-transparent p-4 text-[13px] leading-[17px] text-white/90 shadow-[0_24px_60px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.14),inset_0_0_0_1px_rgb(255_255_255/0.03)] backdrop-blur-2xl backdrop-saturate-150">
      <ModePicker
        mode={draft().mode}
        onChange={(mode) => setDraft((current) => ({ ...current, mode }))}
      />

      <Show when={draft().mode === "manual"}>
        <SpeedSlider
          rpm={draft().manualRPM}
          onChange={(manualRPM) =>
            setDraft((current) => ({ ...current, manualRPM }))
          }
        />
      </Show>
      <Show when={draft().mode === "curve"}>
        <CurveEditor
          points={draft().curve}
          temperature={machine().smoothedTemperature}
          onChange={(curve) => setDraft((current) => ({ ...current, curve }))}
        />
      </Show>

      <hr class="border-white/10" />
      <div class="space-y-3">
        <FanRow name="Left side" rpm={machine().fans[0]} />
        <FanRow name="Right side" rpm={machine().fans[1]} />
      </div>

      <hr class="border-white/10" />
      <PowerFlowRow
        watts={machine().watts}
        chargingWatts={machine().chargingWatts}
        isPluggedIn={props.conditions.isPluggedIn}
      />

      <hr class="border-white/10" />
      <div class="space-y-2.5">
        <ThermalPressureRow isFair={isUnderThermalPressure(machine())} />
        <TemperatureRow icon="cpu" name="CPU Core" celsius={machine().cpu} />
        <TemperatureRow
          icon="cube"
          name="GPU Cluster"
          celsius={machine().gpu}
        />
        <TemperatureRow
          icon="internaldrive"
          name="SSD"
          celsius={machine().ssd}
        />
        <TemperatureRow
          icon="battery.75percent"
          name="Battery"
          celsius={machine().battery}
        />
        <TemperatureRow
          icon="powerplug"
          name="Power Supply"
          celsius={machine().powerSupply}
        />
      </div>

      <hr class="border-white/10" />
      <div class="flex items-center gap-2">
        <FooterButton label="Settings (in the app)">
          <Symbol name="gearshape" />
        </FooterButton>
        <Show when={hasChanges()}>
          <div class="mx-auto flex gap-2">
            <button
              type="button"
              onClick={() => setDraft(applied())}
              class="h-8 rounded-full border border-white/10 bg-white/[0.08] px-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.1)] transition-colors hover:bg-white/15"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={apply}
              class="h-8 rounded-full bg-[#a35fae] px-4 font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] transition-colors hover:bg-[#b06cb8]"
            >
              Apply
            </button>
          </div>
        </Show>
        <FooterButton label="Quit (in the app)" class="ml-auto">
          <Symbol name="power" />
        </FooterButton>
      </div>
    </div>
  );
};
