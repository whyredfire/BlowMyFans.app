import { repositoryURL } from "./links.ts";

const changeKinds = ["new", "improved", "fixed"] as const;

export type ChangeKind = (typeof changeKinds)[number];

interface GitHubRelease {
  tag_name: string;
  html_url: string;
  published_at: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
}

const kindOfHeading = (heading: string) =>
  changeKinds.find((kind) => kind === heading.trim().toLowerCase());

const parseChanges = (notes: string) => {
  let kind: ChangeKind | undefined;

  return notes.split("\n").flatMap((line) => {
    const trimmed = line.trim();
    const heading = /^#+ (?<heading>.+)$/u.exec(trimmed)?.groups?.heading;

    if (heading) {
      kind = kindOfHeading(heading);

      return [];
    }

    const text = /^[-*] (?<text>.+)$/u.exec(trimmed)?.groups?.text;

    return kind && text ? [{ kind, text }] : [];
  });
};

/** The latest published releases, with the changes their notes list under "## New", "## Improved" and "## Fixed". */
export const fetchReleases = async (count: number) => {
  const api = repositoryURL.replace(
    "https://github.com/",
    "https://api.github.com/repos/"
  );

  const response = await fetch(`${api}/releases?per_page=${count}`, {
    headers: { Accept: "application/vnd.github+json" },
  });

  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status}`);
  }

  const releases: GitHubRelease[] = await response.json();

  return releases.flatMap((release) =>
    release.draft || release.prerelease
      ? []
      : [
          {
            version: release.tag_name.replace(/^v/u, ""),
            date: new Date(release.published_at),
            url: release.html_url,
            changes: parseChanges(release.body ?? ""),
          },
        ]
  );
};
