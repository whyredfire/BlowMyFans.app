import { createMemo, createSignal, For, Show } from "solid-js";

import {
  addPoint,
  movePoint,
  removePoint,
  speedAt,
  temperatureRange,
} from "../../curve.ts";
import type { CurvePoint } from "../../curve.ts";
import { curveRPM, fanRange } from "../../simulation.ts";
import type { Mode } from "../../simulation.ts";
import { Symbol } from "./symbol.tsx";

const accent = "#b06cb8";

const modes: { id: Mode; title: string }[] = [
  { id: "automatic", title: "Auto" },
  { id: "manual", title: "Manual" },
  { id: "curve", title: "Curve" },
  { id: "fullBlast", title: "Full Blast" },
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

interface ModePickerProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

/** The app's segmented mode control. */
export const ModePicker = (props: ModePickerProps) => {
  const selected = () => modes.findIndex((item) => item.id === props.mode);

  const touchesSelection = (index: number) =>
    index === selected() || index - 1 === selected();

  return (
    <fieldset class="flex h-[30px] items-center rounded-full border border-white/10 bg-white/[0.04] p-[3px] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
      <legend class="sr-only">Mode</legend>
      <For each={modes}>
        {(item, index) => (
          <>
            <Show when={index() > 0}>
              <span
                class={[
                  "h-3.5 w-px shrink-0",
                  touchesSelection(index()) ? "bg-transparent" : "bg-white/20",
                ]}
              />
            </Show>
            <label
              class={[
                "flex h-full flex-1 cursor-pointer items-center justify-center rounded-full text-[13px] font-medium whitespace-nowrap text-white/90 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-white/60",
                item.id === props.mode
                  ? "bg-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]"
                  : "hover:bg-white/[0.06]",
              ]}
            >
              <input
                type="radio"
                name="mode"
                class="sr-only"
                checked={item.id === props.mode}
                onChange={() => props.onChange(item.id)}
              />
              {item.title}
            </label>
          </>
        )}
      </For>
    </fieldset>
  );
};

const sliderStart = fanRange.min - (fanRange.max - fanRange.min) * 0.05;

const snapToSlider = (rpm: number) =>
  rpm < (sliderStart + fanRange.min) / 2
    ? 0
    : clamp(Math.round(rpm / 50) * 50, fanRange.min, fanRange.max);

const arrowStep = (key: string) => {
  if (key === "ArrowRight" || key === "ArrowUp") {
    return 100;
  }

  if (key === "ArrowLeft" || key === "ArrowDown") {
    return -100;
  }

  return 0;
};

interface SpeedSliderProps {
  rpm: number;
  onChange: (rpm: number) => void;
}

/** One speed for every fan, snapped to 50 RPM, with Off one notch below the minimum. */
export const SpeedSlider = (props: SpeedSliderProps) => {
  const fraction = () =>
    (Math.max(props.rpm, sliderStart) - sliderStart) /
    (fanRange.max - sliderStart);

  const label = () =>
    props.rpm < fanRange.min
      ? "Off"
      : `${props.rpm.toLocaleString("en-US")} RPM`;

  const set = (rpm: number) => props.onChange(snapToSlider(rpm));

  const nudge = (delta: number) => {
    if (props.rpm < fanRange.min) {
      set(delta > 0 ? fanRange.min : 0);
    } else if (props.rpm === fanRange.min && delta < 0) {
      set(0);
    } else {
      set(Math.max(props.rpm + delta, fanRange.min));
    }
  };

  return (
    <div class="space-y-1">
      <div class="flex items-center gap-2">
        <span class="flex w-[18px] shrink-0 justify-center">
          <Symbol name="fan.fill" class="opacity-55" />
        </span>
        <span>All fans</span>
        <span class="ml-auto font-medium tabular-nums">{label()}</span>
      </div>
      <input
        type="range"
        aria-label="Speed for all fans"
        aria-valuetext={label()}
        min={sliderStart}
        max={fanRange.max}
        step="any"
        value={Math.max(props.rpm, sliderStart)}
        onInput={(event) => set(event.currentTarget.valueAsNumber)}
        onKeyDown={(event) => {
          const delta = arrowStep(event.key);

          if (delta !== 0) {
            event.preventDefault();

            nudge(delta);
          }
        }}
        class="speed-slider ml-[26px] h-5 w-[calc(100%-26px)]"
        style={{ "--fill": `${fraction() * 100}%` }}
      />
    </div>
  );
};

const width = 308;
const height = 150;
const plot = { left: 34, right: 2, top: 6, bottom: 20 };
const plotWidth = width - plot.left - plot.right;
const plotHeight = height - plot.top - plot.bottom;
const span = temperatureRange.max - temperatureRange.min;
const temperatureTicks = [40, 60, 80, 100];
const speedTicks = [0, 0.5, 1];
const hitRadius = 10;

const x = (celsius: number) =>
  plot.left + ((celsius - temperatureRange.min) / span) * plotWidth;

const y = (speed: number) => plot.top + (1 - speed) * plotHeight;

const chartPosition = (event: MouseEvent, chart: SVGSVGElement) => {
  const bounds = chart.getBoundingClientRect();

  return {
    px: ((event.clientX - bounds.left) / bounds.width) * width,
    py: ((event.clientY - bounds.top) / bounds.height) * height,
  };
};

const curveValueAt = (event: MouseEvent, chart: SVGSVGElement) => {
  const { px, py } = chartPosition(event, chart);

  return {
    celsius: temperatureRange.min + ((px - plot.left) / plotWidth) * span,
    speed: 1 - (py - plot.top) / plotHeight,
  };
};

interface CurveEditorProps {
  points: CurvePoint[];
  temperature: number;
  onChange: (points: CurvePoint[]) => void;
}

/** The app's curve editor: drag points, double-click to add or remove one. */
export const CurveEditor = (props: CurveEditorProps) => {
  const [dragging, setDragging] = createSignal<number | null>(null);

  const celsius = () =>
    clamp(props.temperature, temperatureRange.min, temperatureRange.max);

  const speed = () => speedAt(props.points, celsius());

  const line = createMemo(() => {
    const samples: string[] = [];

    for (let t = temperatureRange.min; t <= temperatureRange.max; t += 0.5) {
      samples.push(
        `${x(t).toFixed(1)},${y(speedAt(props.points, t)).toFixed(1)}`
      );
    }

    return `M${samples.join("L")}`;
  });

  const area = () =>
    `${line()}L${x(temperatureRange.max)},${y(0)}L${x(temperatureRange.min)},${y(0)}Z`;

  const reading = () =>
    speed() === 0
      ? "Off"
      : `${Math.round(speed() * 100)}% (${curveRPM(props.points, props.temperature).toLocaleString("en-US")} RPM)`;

  const pointAt = (event: MouseEvent, chart: SVGSVGElement) => {
    const { px, py } = chartPosition(event, chart);

    return props.points.find(
      (point) =>
        Math.hypot(x(point.temperature) - px, y(point.speed) - py) <= hitRadius
    );
  };

  const toggleAt = (event: MouseEvent, chart: SVGSVGElement) => {
    const hit = pointAt(event, chart);

    if (hit) {
      props.onChange(removePoint(props.points, hit.id));

      return;
    }

    const value = curveValueAt(event, chart);

    props.onChange(addPoint(props.points, value.celsius, value.speed));
  };

  const dragTo = (event: PointerEvent, chart: SVGSVGElement) => {
    const id = dragging();

    if (id === null) {
      return;
    }

    const value = curveValueAt(event, chart);

    props.onChange(movePoint(props.points, id, value.celsius, value.speed));
  };

  return (
    <div class="space-y-1.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        class="w-full touch-none select-none"
        aria-label="Fan curve: drag points to adjust, double-click to add or remove a point"
        onPointerMove={(event) => dragTo(event, event.currentTarget)}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
        onDblClick={(event) => toggleAt(event, event.currentTarget)}
      >
        <defs>
          <linearGradient id="panel-curve-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color={accent} stop-opacity="0.28" />
            <stop offset="1" stop-color={accent} stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <For each={temperatureTicks}>
          {(tick) => (
            <g>
              <line
                x1={x(tick)}
                x2={x(tick)}
                y1={plot.top}
                y2={y(0)}
                stroke="white"
                stroke-opacity={0.08}
                stroke-width={0.5}
              />
              <text
                x={x(tick)}
                y={height - 4}
                text-anchor="middle"
                font-size="10"
                fill="white"
                fill-opacity={0.5}
              >
                {tick}°
              </text>
            </g>
          )}
        </For>
        <For each={speedTicks}>
          {(tick) => (
            <g>
              <line
                x1={plot.left}
                x2={width - plot.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="white"
                stroke-opacity={0.08}
                stroke-width={0.5}
              />
              <text
                x={plot.left - 6}
                y={y(tick) + 3.5}
                text-anchor="end"
                font-size="10"
                fill="white"
                fill-opacity={0.5}
              >
                {tick * 100}%
              </text>
            </g>
          )}
        </For>
        <path d={area()} fill="url(#panel-curve-fill)" />
        <path
          d={line()}
          fill="none"
          stroke={accent}
          stroke-width={2.5}
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <line
          x1={x(celsius())}
          x2={x(celsius())}
          y1={plot.top}
          y2={y(0)}
          stroke="white"
          stroke-opacity={0.3}
          stroke-dasharray="2 3"
        />
        <For each={props.points} keyed={(point) => point.id}>
          {(point) => (
            <circle
              cx={x(point().temperature)}
              cy={y(point().speed)}
              r={dragging() === point().id ? 8 : 5.5}
              fill="white"
              stroke={accent}
              stroke-width={2.5}
              class="cursor-grab drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.35)] transition-[r] active:cursor-grabbing"
              onPointerDown={(event) => {
                event.currentTarget.ownerSVGElement?.setPointerCapture(
                  event.pointerId
                );

                setDragging(point().id);
              }}
            />
          )}
        </For>
        <circle
          cx={x(celsius())}
          cy={y(speed())}
          r={4.5}
          fill="#ff9f0a"
          class="drop-shadow-[0_0_4px_rgb(255_159_10/0.7)]"
        />
      </svg>
      <p class="text-[11px] text-white/50 tabular-nums">
        CPU {Math.round(props.temperature)}° → {reading()}
      </p>
    </div>
  );
};
