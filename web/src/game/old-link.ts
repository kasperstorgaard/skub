import { getLevel } from "@/game/levels.ts";
import type { Puzzle } from "@/game/types.ts";
import { getLevelParam } from "@/game/url.ts";

/**
 * Where a link from before levels goes, or null when it needs no redirect.
 * Moves with no level are on the authored board, and are kept.
 */
export function getOldLinkHref(
  url: URL,
  puzzle: Pick<Puzzle, "minMoves">,
): string | null {
  if (!url.searchParams.has("moves") || getLevelParam(url.searchParams)) {
    return null;
  }
  const next = new URL(url);
  next.searchParams.set("level", getLevel(puzzle.minMoves));
  return next.href;
}
