// What the service worker and the offline puzzle page agree on.
import type { Puzzle } from "@/game/types.ts";

/** The document that answers any puzzle URL offline. */
export const OFFLINE_PUZZLE = "/puzzles/offline";

/** The cache of puzzle files, kept by every build. Bump with the file's shape: the worker drops the old name. */
export const PUZZLE_CACHE = "skub-puzzles-1";

/** A puzzle as the device keeps it: the same for every player and build. */
export type PuzzleFile = Pick<
  Puzzle,
  | "name"
  | "number"
  | "onboardingLevel"
  | "board"
  | "minMoves"
  | "flashStart"
  | "mediumStart"
  | "easyStart"
> & {
  /** The puzzle's day in the archive; null when it has none. Made server-side: browsers may lack Temporal. */
  archiveHref: string | null;
};

export function getPuzzleFileHref(slug: string) {
  return `/api/puzzles/${slug}`;
}

/** The slug a puzzle page's path names; undefined for any other path. */
export function getPuzzleSlug(pathname: string): string | undefined {
  return /^\/puzzles\/([^/]+)$/.exec(pathname)?.[1];
}

/** The first listed puzzle whose file is saved (`saved` holds paths) and isn't excluded. */
export function pickNextSlug(
  listed: readonly string[],
  {
    saved,
    excluded,
  }: { saved: readonly string[]; excluded: readonly (string | undefined)[] },
) {
  return listed.find(
    (slug) =>
      saved.includes(getPuzzleFileHref(slug)) && !excluded.includes(slug),
  );
}
