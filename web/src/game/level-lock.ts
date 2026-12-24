import { getPlayedLevel } from "@/game/levels.ts";
import type { Level } from "@/game/levels.ts";
import type { Puzzle } from "@/game/types.ts";
import { levelQuery } from "@/game/url.ts";

/**
 * Where a bare puzzle URL goes when the player picked a level for it: the
 * lock's board, or the authored one when the puzzle has no such level. Any
 * param keeps the URL where it is.
 */
export function getLockHref(
  url: Pick<URL, "search">,
  puzzle: Pick<Puzzle, "slug" | "minMoves" | "mediumStart" | "easyStart">,
  lock: Level | null,
): string | null {
  if (!lock || url.search !== "") return null;
  return `/puzzles/${puzzle.slug}${levelQuery(getPlayedLevel(puzzle, lock))}`;
}
