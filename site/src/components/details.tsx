import { For, Show } from "solid-js";

import { translateURL } from "../links.ts";

interface Detail {
  title: string;
  text: string;
  link?: { href: string; label: string };
}

const details: Detail[] = [
  {
    title: "Every sensor",
    text: "CPU, GPU, SSD, battery and more, named for your Mac's model. Keep any of them in the menu bar, in °C or °F.",
  },
  {
    title: "Where the power goes",
    text: "See whether your Mac runs on the adapter or the battery, what it draws, and how fast it charges.",
  },
  {
    title: "Your panel",
    text: "Hide the sections you don't need and pick which temperatures it lists.",
  },
  {
    title: "Plugged in or on battery",
    text: "Give each its own mode, like Curve at your desk and Auto on the go. It switches as you plug in or unplug.",
  },
  {
    title: "Thermal pressure",
    text: "A coloured dot on the icon when macOS starts slowing your Mac down to cool it.",
  },
  {
    title: "Hands back cleanly",
    text: "Fans return to macOS when the app quits, crashes, hangs or your Mac sleeps. If macOS isn't ready, or your Mac gets too hot, they run at full speed.",
  },
  {
    title: "Barely there",
    text: "It reads only what's on screen: well under 1% CPU, and its helper sleeps when there's nothing to do.",
  },
  {
    title: "Keeps itself current",
    text: "Signed updates install in the background, without stealing focus.",
  },
  {
    title: "Speaks your language",
    text: "Follows your Mac's language, in Chinese, Dutch, French, German, Italian, Japanese, Polish, Portuguese, Russian and Spanish.",
    link: { href: translateURL, label: "Help translate" },
  },
];

const settingsTabs = [
  { name: "general", title: "General settings", height: 636 },
  { name: "panel", title: "Choosing what the panel shows", height: 546 },
  { name: "advanced", title: "The helper and updates", height: 477 },
];

export const Details = () => (
  <section class="mx-auto max-w-5xl px-6 pt-32">
    <h2 class="text-3xl font-semibold tracking-[-0.02em] text-white sm:text-4xl">
      The details.
    </h2>
    <div class="mt-12 grid gap-12 lg:grid-cols-[1fr_400px] lg:items-start">
      <dl class="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-1">
        <For each={details}>
          {(detail) => (
            <div class="border-t border-white/10 py-6">
              <dt class="font-medium text-white">{detail.title}</dt>
              <dd class="mt-2 leading-relaxed text-neutral-400">
                {detail.text}
                <Show when={detail.link}>
                  {(link) => (
                    <>
                      {" "}
                      <a
                        href={link().href}
                        class="text-neutral-200 underline decoration-neutral-600 underline-offset-4 transition-colors hover:text-white"
                      >
                        {link().label}
                      </a>
                    </>
                  )}
                </Show>
              </dd>
            </div>
          )}
        </For>
      </dl>
      <div class="mx-auto grid max-w-[400px] items-start sm:max-w-none sm:grid-cols-3 lg:grid-cols-1">
        <For each={settingsTabs}>
          {(tab) => (
            <img
              src={`/screenshots/settings-${tab.name}.webp`}
              alt={tab.title}
              width={572}
              height={tab.height}
              loading="lazy"
              class="w-full"
            />
          )}
        </For>
      </div>
    </div>
  </section>
);
