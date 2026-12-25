import {
  getFlashLevel,
  getLevel,
  getOfferedLevels,
  LEVELS,
} from "@/game/levels.ts";
import type { Puzzle } from "@/game/types.ts";
import { getLevelParam, getResetHref, isFlashVariant } from "@/game/url.ts";

/**
 * Where a link from before levels goes, or null when it needs no redirect. A
 * Flash link drops its moves, which are on Flash's own board, for the level
 * that board maps to, or the next one up on offer. Moves with no level are on
 * the authored board, and are kept.
 */
export function getOldLinkHref(
  url: URL,
  puzzle: Pick<Puzzle, "minMoves" | "flashStart" | "mediumStart" | "easyStart">,
): string | null {
  if (isFlashVariant(url.searchParams) && puzzle.flashStart) {
    const mapped = getFlashLevel(puzzle.minMoves, puzzle.flashStart);
    const level = getOfferedLevels(puzzle).find(
      (offered) => LEVELS.indexOf(offered) >= LEVELS.indexOf(mapped),
    )!;
    const next = new URL(getResetHref(url.href));
    for (const key of ["variant", "closed", "error"]) {
      next.searchParams.delete(key);
    }
    next.searchParams.set("level", level);
    return next.href;
  }

  if (!url.searchParams.has("moves") || getLevelParam(url.searchParams)) {
    return null;
  }
  const next = new URL(url);
  next.searchParams.set("level", getLevel(puzzle.minMoves));
  return next.href;
}
