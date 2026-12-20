import { encodeMoves } from "@/game/strings.ts";
import type { Move } from "@/game/types.ts";
import { setFlashVariant } from "@/game/url.ts";

/** The moves a replay plays: a Flash solve's come after its Flash start. */
export function getReplayMoves(
  solve: { moves: Move[]; flash: boolean },
  flashStart: Move[] = [],
): Move[] {
  return solve.moves.slice(solve.flash ? flashStart.length : 0);
}

/** The replay URL with its moves, and `?variant=flash` ahead of them for a Flash solve. */
export function getReplayLandingHref(
  href: string,
  { moves, flash }: { moves: Move[]; flash: boolean },
): string {
  const url = new URL(href);
  url.search = "";
  if (flash) setFlashVariant(url.searchParams);
  url.searchParams.set("moves", encodeMoves(moves));
  return url.href;
}

/** Where the solutions list is for the solve's variant. */
export function getSolutionsBackHref(slug: string, flash: boolean): string {
  return `/puzzles/${slug}/solutions${flash ? "?variant=flash" : ""}`;
}

/** The links one step back and forward from the cursor, `null` at either end. */
export function getReplaySteps(
  href: string,
  total: number,
): { prev: string | null; next: string | null } {
  const parsed = parseInt(new URL(href).searchParams.get("cursor") ?? "", 10);
  const cursor = Math.min(parsed >= 0 ? parsed : total, total);
  const at = (to: number) => {
    const target = new URL(href);
    target.searchParams.set("cursor", to.toString());
    return target.href;
  };
  return {
    prev: cursor > 0 ? at(cursor - 1) : null,
    next: cursor < total ? at(cursor + 1) : null,
  };
}
