import { isValidSolution, resolveMoves } from "@/game/board.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import {
  encodeState,
  flashQuery,
  isFlashVariant,
  setFlashVariant,
} from "@/game/url.ts";

const NAME_MAX = 30;

/** A solve as the request carries it: everything the server needs. */
export type SolveAction = {
  slug: string;
  /** Made by the client, so a redelivered solve is the same solve. */
  id: string;
  name: string;
  /** The moves played, after the Flash start when `flash` is on. */
  moves: Move[];
  flash: boolean;
};

/**
 * The solve a form post carries: `id`, `moves` (JSON) and optional `name`
 * fields, and the variant from the URL's `?variant=flash`. Malformed fields throw.
 */
export function parseSolve(
  slug: string,
  form: FormData,
  url: URL,
): SolveAction {
  const id = form.get("id")?.toString() ?? "";
  if (!id) throw new Error("Solve without an id");

  const moves: Move[] = JSON.parse(form.get("moves")?.toString() ?? "");
  const name = form.get("name")?.toString().trim().slice(0, NAME_MAX) ?? "";

  return {
    slug,
    id,
    name,
    moves,
    flash: isFlashVariant(url.searchParams),
  };
}

/**
 * The whole solve, Flash start first, when the moves replay to a solved board;
 * otherwise `null`. Flash needs a puzzle that has a Flash start.
 */
export function getSolveMoves(
  action: Pick<SolveAction, "moves" | "flash">,
  puzzle: Pick<Puzzle, "board" | "flashStart">,
): Move[] | null {
  if (action.flash && !puzzle.flashStart) return null;
  const moves = [
    ...(action.flash ? (puzzle.flashStart ?? []) : []),
    ...action.moves,
  ];
  try {
    return isValidSolution(resolveMoves(puzzle.board, moves)) ? moves : null;
  } catch {
    return null;
  }
}

/** Where a recorded solve lands: the solved board, same moves, same variant. */
export function getSolveHref({
  slug,
  moves,
  flash,
}: Pick<SolveAction, "slug" | "moves" | "flash">): string {
  const params = new URLSearchParams(encodeState({ moves }));
  if (flash) setFlashVariant(params);
  const query = params.toString();
  return `/puzzles/${slug}${query ? `?${query}` : ""}`;
}

/** The form a solve posts: the fields `parseSolve` reads. */
export function getSolveForm({
  id,
  name,
  moves,
}: Pick<SolveAction, "id" | "name" | "moves">): FormData {
  const form = new FormData();
  form.set("id", id);
  form.set("name", name);
  form.set("moves", JSON.stringify(moves));
  return form;
}

/** Where a solve posts: the puzzle, with the variant. */
export function getSolvePostHref({
  slug,
  flash,
}: Pick<SolveAction, "slug" | "flash">): string {
  return `/puzzles/${slug}${flashQuery(flash)}`;
}

/** Where a solve that doesn't replay goes: the puzzle, with the error. */
export function getSolveErrorHref({
  slug,
  flash,
}: Pick<SolveAction, "slug" | "flash">): string {
  const params = new URLSearchParams({ error: "invalid solve" });
  if (flash) setFlashVariant(params);
  return `/puzzles/${slug}?${params}`;
}
