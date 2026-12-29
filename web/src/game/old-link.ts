import {
  getLevel,
  getOfferedFlashLevel,
  getOfferedLevels,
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
    const level = getOfferedFlashLevel(getOfferedLevels(puzzle), {
      minMoves: puzzle.minMoves,
      flashStart: puzzle.flashStart,
    });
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

/** Where an old Flash link to the solutions goes: the page without its variant, or null when it isn't one. */
export function getOldSolutionsHref(url: URL): string | null {
  if (!isFlashVariant(url.searchParams)) return null;
  const next = new URL(url);
  next.searchParams.delete("variant");
  return next.href;
}
