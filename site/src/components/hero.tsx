import { createSignal, For } from "solid-js";

import { brewCommands } from "../links.ts";
import type { Conditions } from "../simulation.ts";
import { CopyCommand } from "./copy-command.tsx";
import { Panel } from "./panel/panel.tsx";

interface Option<Value> {
  value: Value;
  title: string;
}

const workloads: Option<Conditions["workload"]>[] = [
  { value: "light", title: "Light" },
  { value: "normal", title: "Normal" },
  { value: "stress", title: "Stress test" },
];

const tallestPanelPixels = 692;

const powerSources: Option<boolean>[] = [
  { value: true, title: "Plugged in" },
  { value: false, title: "On battery" },
];

interface ChoicesProps<Value> {
  title: string;
  options: Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

const Choices = <Value,>(props: ChoicesProps<Value>) => (
  <fieldset>
    <legend class="text-xs font-medium tracking-wide text-white/50 uppercase">
      {props.title}
    </legend>
    <div class="mt-3 flex flex-wrap gap-2">
      <For each={props.options}>
        {(option) => (
          <label
            class={[
              "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-white",
              option.value === props.value
                ? "border-transparent bg-white text-neutral-900"
                : "border-white/20 text-white/80 hover:bg-white/10",
            ]}
          >
            <input
              type="radio"
              name={props.title}
              class="sr-only"
              checked={option.value === props.value}
              onChange={() => props.onChange(option.value)}
            />
            {option.title}
          </label>
        )}
      </For>
    </div>
  </fieldset>
);

const Desktop = () => {
  const [conditions, setConditions] = createSignal<Conditions>({
    workload: "normal",
    isPluggedIn: true,
  });

  return (
    <div class="relative mt-16 overflow-hidden rounded-2xl border border-white/10 sm:mt-20 sm:rounded-3xl">
      <div
        aria-hidden="true"
        class="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 90% at 15% 0%, #4c5fd7 0%, transparent 55%), radial-gradient(90% 80% at 100% 100%, #b04aa8 0%, transparent 60%), linear-gradient(160deg, #1d2257 0%, #2a1c4a 55%, #120f24 100%)",
        }}
      />
      <div class="relative flex flex-col items-center gap-8 px-4 py-10 sm:flex-row sm:justify-between sm:px-16 sm:py-14">
        <div class="flex max-w-xs flex-col items-center text-center sm:items-start sm:text-left">
          <p class="text-lg font-medium text-white">Try it.</p>
          <p class="mt-2 leading-relaxed text-white/70">
            This is the real panel, running on a simulated Mac. Switch modes,
            drag the slider or the curve, then press Apply and watch the fans
            respond.
          </p>
          <div class="mt-8 space-y-5">
            <Choices
              title="Simulated workload"
              options={workloads}
              value={conditions().workload}
              onChange={(workload) =>
                setConditions((current) => ({ ...current, workload }))
              }
            />
            <Choices
              title="Power"
              options={powerSources}
              value={conditions().isPluggedIn}
              onChange={(isPluggedIn) =>
                setConditions((current) => ({ ...current, isPluggedIn }))
              }
            />
          </div>
        </div>
        <div style={{ "min-height": `${tallestPanelPixels}px` }}>
          <Panel conditions={conditions()} />
        </div>
      </div>
    </div>
  );
};

export const Hero = () => (
  <section id="top" class="mx-auto max-w-5xl px-6 pt-16 sm:pt-24">
    <div class="mx-auto flex max-w-2xl flex-col items-center text-center">
      <img
        src="/icon.png"
        alt=""
        width={112}
        height={112}
        class="size-24 sm:size-28"
      />
      <h1 class="mt-8 text-4xl font-semibold tracking-[-0.03em] text-balance text-white sm:text-6xl">
        Fan control for your Mac.
      </h1>
      <p class="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-neutral-400">
        A small menu bar app that shows your Mac's temperatures and puts you in
        charge of its fans.
      </p>
      <CopyCommand
        commands={brewCommands}
        class="mt-10 w-full max-w-xl text-left"
      />
      <p class="mt-4 text-sm text-neutral-500">
        or{" "}
        <a
          href="#download"
          class="text-neutral-300 underline decoration-neutral-600 underline-offset-4 transition-colors hover:text-white"
        >
          download the app
        </a>{" "}
        · Apple silicon, macOS 26 or later
      </p>
    </div>
    <Desktop />
  </section>
);
