import type { Level } from "@/game/levels.ts";
import { encodeMoves } from "@/game/strings.ts";
import type { Move } from "@/game/types.ts";
import { setVariant } from "@/game/url.ts";

/** The moves a replay plays: those after its Flash or level start. */
export function getReplayMoves(moves: Move[], start: Move[] = []): Move[] {
  return moves.slice(start.length);
}

/** The replay URL with its moves, and the solve's variant or level ahead of them. */
export function getReplayLandingHref(
  href: string,
  solve: { moves: Move[]; flash: boolean; level: Level },
): string {
  const url = new URL(href);
  url.search = "";
  setVariant(url.searchParams, solve);
  url.searchParams.set("moves", encodeMoves(solve.moves));
  return url.href;
}

/** Where the solutions list is for the solve's variant. */
export function getSolutionsBackHref(slug: string, flash: boolean): string {
  return `/puzzles/${slug}/solutions${flash ? "?variant=flash" : ""}`;
}
