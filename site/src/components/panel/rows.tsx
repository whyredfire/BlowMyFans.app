import { For } from "solid-js";

import { fanRange } from "../../simulation.ts";
import { Symbol } from "./symbol.tsx";
import type { SymbolName } from "./symbol.tsx";

interface IconProps {
  name: SymbolName;
}

const Icon = (props: IconProps) => (
  <span class="flex w-[18px] shrink-0 justify-center">
    <Symbol name={props.name} class="opacity-55" />
  </span>
);

interface FanRowProps {
  name: string;
  rpm: number;
}

export const FanRow = (props: FanRowProps) => (
  <div class="space-y-1.5">
    <div class="flex items-center gap-2">
      <Icon name="fan" />
      <span>{props.name}</span>
      <span class="ml-auto text-white/50 tabular-nums">
        {props.rpm > 0
          ? `${Math.round(props.rpm).toLocaleString("en-US")} RPM`
          : "Off"}
      </span>
    </div>
    <div class="ml-[26px] h-1 rounded-full bg-white/12">
      <div
        class="h-full rounded-full bg-linear-to-b from-[#c88fcf] to-[#a865b1] transition-[width] duration-700 ease-out"
        style={{ width: `${Math.min(props.rpm / fanRange.max, 1) * 100}%` }}
      />
    </div>
  </div>
);

interface PowerNode {
  symbol: SymbolName;
  title: string;
  watts: number;
}

const wattsText = (watts: number) =>
  `${watts < 10 ? watts.toFixed(1) : Math.round(watts)} W`;

interface PowerColumnProps {
  nodes: PowerNode[];
}

const PowerColumn = (props: PowerColumnProps) => (
  <div class="flex flex-1 flex-col gap-1.5">
    <For each={props.nodes} keyed={(node) => node.symbol}>
      {(node) => (
        <div
          title={node().title}
          class="flex items-center justify-center gap-2 rounded-[10px] bg-white/[0.06] py-[9px] text-white/55"
        >
          <Symbol name={node().symbol} class="opacity-90" />
          <span class="sr-only">{node().title}</span>
          <span class="tabular-nums">{wattsText(node().watts)}</span>
        </div>
      )}
    </For>
  </div>
);

interface PowerFlowRowProps {
  watts: number;
  chargingWatts: number;
  isPluggedIn: boolean;
}

export const PowerFlowRow = (props: PowerFlowRowProps) => {
  const sources = () => {
    const adapter: PowerNode = {
      symbol: "bolt.fill",
      title: "Power adapter",
      watts: props.watts + props.chargingWatts,
    };

    const battery: PowerNode = {
      symbol: "battery.75percent",
      title: "Battery",
      watts: props.watts,
    };

    return [props.isPluggedIn ? adapter : battery];
  };

  const destinations = () => {
    const nodes: PowerNode[] = [
      { symbol: "laptopcomputer", title: "This Mac", watts: props.watts },
    ];

    if (props.chargingWatts > 0) {
      nodes.push({
        symbol: "battery.100percent.bolt",
        title: "Charging",
        watts: props.chargingWatts,
      });
    }

    return nodes;
  };

  return (
    <div class="flex items-center gap-2.5">
      <PowerColumn nodes={sources()} />
      <Symbol name="arrow.right" class="opacity-35" />
      <PowerColumn nodes={destinations()} />
    </div>
  );
};

interface ThermalPressureRowProps {
  isFair: boolean;
}

export const ThermalPressureRow = (props: ThermalPressureRowProps) => (
  <div class="flex items-center gap-2">
    <Icon name="gauge.with.dots.needle.50percent" />
    <span>Thermal pressure</span>
    <span
      class={[
        "ml-auto size-[7px] rounded-full",
        props.isFair ? "bg-yellow-400" : "bg-[#32d74b]",
      ]}
    />
    <span class="text-white/50">{props.isFair ? "Fair" : "Nominal"}</span>
  </div>
);

interface TemperatureRowProps {
  icon: SymbolName;
  name: string;
  celsius: number;
}

const temperatureTint = (celsius: number) => {
  if (celsius >= 95) {
    return "text-[#ff453a]";
  }

  return celsius >= 80 ? "text-[#ff9f0a]" : "text-white/90";
};

export const TemperatureRow = (props: TemperatureRowProps) => (
  <div class="flex items-center gap-2">
    <Icon name={props.icon} />
    <span>{props.name}</span>
    <span class={["ml-auto tabular-nums", temperatureTint(props.celsius)]}>
      {Math.round(props.celsius)}°
    </span>
  </div>
);
