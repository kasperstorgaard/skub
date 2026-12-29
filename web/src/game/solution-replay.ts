import type { Level } from "@/game/levels.ts";
import { encodeMoves } from "@/game/strings.ts";
import type { Move } from "@/game/types.ts";
import { levelQuery } from "@/game/url.ts";

/** The moves a replay plays: those after its level start. */
export function getReplayMoves(moves: Move[], start: Move[] = []): Move[] {
  return moves.slice(start.length);
}

/** The replay URL with its moves, and the solve's level ahead of them. */
export function getReplayLandingHref(
  href: string,
  solve: { moves: Move[]; level: Level },
): string {
  const url = new URL(href);
  url.search = "";
  url.searchParams.set("level", solve.level);
  url.searchParams.set("moves", encodeMoves(solve.moves));
  return url.href;
}

/** Where the solutions list is for a level. */
export function getSolutionsBackHref(slug: string, level: Level): string {
  return `/puzzles/${slug}/solutions${levelQuery(level)}`;
}
