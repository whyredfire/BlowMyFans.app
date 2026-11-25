const sizes = {
  fan: [17, 16],
  "fan.fill": [17, 16],
  cpu: [16, 15],
  cube: [16, 17],
  internaldrive: [18, 13],
  "battery.75percent": [22, 11],
  powerplug: [19, 12],
  "gauge.with.dots.needle.50percent": [15, 15],
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names
  gearshape: [16, 16],
  power: [15, 16],
  "bolt.fill": [13, 17],
  laptopcomputer: [22, 13],
  "battery.100percent.bolt": [22, 14],
  "arrow.right": [16, 12],
} as const;

/** An SF Symbol rendered from macOS at the panel's 13 pt size. */
export type SymbolName = keyof typeof sizes;

interface SymbolProps {
  name: SymbolName;
  class?: string;
}

export const Symbol = (props: SymbolProps) => (
  <img
    src={`/symbols/${props.name}.png`}
    alt=""
    width={sizes[props.name][0]}
    height={sizes[props.name][1]}
    class={props.class}
  />
);
