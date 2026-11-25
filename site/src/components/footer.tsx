import { releasesURL, repositoryURL, translateURL } from "../links.ts";

export const Footer = () => (
  <footer class="mx-auto max-w-5xl px-6">
    <div class="flex flex-col gap-3 border-t border-white/10 py-8 text-sm text-neutral-500 sm:flex-row sm:justify-between">
      <p>
        Blow My Fans by{" "}
        <a
          href="https://whyredfire.dev"
          class="text-neutral-300 transition-colors hover:text-white"
        >
          whyredfire
        </a>
      </p>
      <div class="flex gap-6">
        <a href={repositoryURL} class="transition-colors hover:text-white">
          Source
        </a>
        <a href={releasesURL} class="transition-colors hover:text-white">
          Releases
        </a>
        <a
          href={`${repositoryURL}/issues`}
          class="transition-colors hover:text-white"
        >
          Feedback
        </a>
        <a href={translateURL} class="transition-colors hover:text-white">
          Translate
        </a>
      </div>
    </div>
  </footer>
);
