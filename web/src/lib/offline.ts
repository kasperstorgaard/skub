// What the service worker and the offline puzzle page agree on.
import type { Puzzle } from "@/game/types.ts";

/** The document that answers any puzzle URL offline. */
export const OFFLINE_PUZZLE = "/puzzles/offline";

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
