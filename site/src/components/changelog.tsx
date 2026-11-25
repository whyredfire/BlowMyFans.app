import { createMemo, Errored, For, Loading, Show } from "solid-js";

import { releasesURL } from "../links.ts";
import { fetchReleases } from "../releases.ts";
import type { ChangeKind } from "../releases.ts";

const shownReleases = 3;

const groups: { kind: ChangeKind; title: string }[] = [
  { kind: "new", title: "New" },
  { kind: "improved", title: "Improved" },
  { kind: "fixed", title: "Fixed" },
];

const dateFormat = new Intl.DateTimeFormat("en", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

export const Changelog = () => {
  const releases = createMemo(() => fetchReleases(shownReleases));

  return (
    <section id="changelog" class="mx-auto max-w-5xl scroll-mt-8 px-6 pt-32">
      <div class="flex items-baseline justify-between gap-6">
        <h2 class="text-3xl font-semibold tracking-[-0.02em] text-white sm:text-4xl">
          What's new.
        </h2>
        <a
          href={releasesURL}
          class="shrink-0 text-sm text-neutral-400 transition-colors hover:text-white"
        >
          All releases →
        </a>
      </div>

      <Errored
        fallback={
          <p class="mt-8 text-neutral-400">
            The changelog couldn't be loaded.{" "}
            <a
              href={releasesURL}
              class="text-neutral-200 underline decoration-neutral-600 underline-offset-4 hover:text-white"
            >
              See the releases on GitHub
            </a>
            .
          </p>
        }
      >
        <Loading>
          <ol class="mt-12">
            <For each={releases()}>
              {(release) => (
                <li class="grid gap-4 border-t border-white/10 py-8 sm:grid-cols-[10rem_1fr]">
                  <div>
                    <a
                      href={release.url}
                      class="font-medium text-white transition-colors hover:text-neutral-300"
                    >
                      {release.version}
                    </a>
                    <p class="mt-1 text-sm text-neutral-500">
                      <time datetime={release.date.toISOString()}>
                        {dateFormat.format(release.date)}
                      </time>
                    </p>
                  </div>
                  <Show
                    when={release.changes.length > 0}
                    fallback={
                      <p class="text-neutral-400">
                        Behind-the-scenes improvements.
                      </p>
                    }
                  >
                    <div class="space-y-5">
                      <For each={groups}>
                        {(group) => {
                          const changes = release.changes.filter(
                            (change) => change.kind === group.kind
                          );

                          return (
                            <Show when={changes.length > 0}>
                              <div>
                                <h3 class="text-sm font-medium text-neutral-500">
                                  {group.title}
                                </h3>
                                <ul class="mt-2 space-y-1.5 leading-relaxed text-neutral-300">
                                  <For each={changes}>
                                    {(change) => <li>{change.text}</li>}
                                  </For>
                                </ul>
                              </div>
                            </Show>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                </li>
              )}
            </For>
          </ol>
        </Loading>
      </Errored>
    </section>
  );
};
