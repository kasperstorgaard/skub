import { isValidSolution, resolveMoves } from "@/game/board.ts";
import { getLevelStart } from "@/game/level-start.ts";
import type { Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import {
  encodeState,
  getLevelParam,
  isFlashVariant,
  setVariant,
  variantQuery,
} from "@/game/url.ts";

const NAME_MAX = 30;

/** A solve as the request carries it: everything the server needs. */
export type SolveAction = {
  slug: string;
  /** Made by the client, so a redelivered solve is the same solve. */
  id: string;
  name: string;
  /** The moves played, after the Flash or level start when either is on. */
  moves: Move[];
  flash: boolean;
  /** A lower level's board; always null with Flash on. */
  level: Level | null;
};

/**
 * The solve a form post carries: `id`, `moves` (JSON) and optional `name`
 * fields, and the variant from the URL's `?variant=flash` or `?level=`. Malformed fields throw.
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

  const flash = isFlashVariant(url.searchParams);
  return {
    slug,
    id,
    name,
    moves,
    flash,
    level: flash ? null : getLevelParam(url.searchParams),
  };
}

/**
 * The whole solve, Flash or level start first, when the moves replay to a
 * solved board; otherwise `null`. Flash needs a puzzle that has a Flash start.
 * A level's start is checked the same way.
 */
export function getSolveMoves(
  action: Pick<SolveAction, "moves" | "flash" | "level">,
  puzzle: Pick<Puzzle, "board" | "flashStart" | "mediumStart" | "easyStart">,
): Move[] | null {
  if (action.flash && !puzzle.flashStart) return null;
  const moves = [
    ...(action.flash
      ? (puzzle.flashStart ?? [])
      : getLevelStart(puzzle, action.level)),
    ...action.moves,
  ];
  try {
    return isValidSolution(resolveMoves(puzzle.board, moves)) ? moves : null;
  } catch {
    return null;
  }
}

function getSolveParams({
  moves,
  flash,
  level,
}: Pick<SolveAction, "moves" | "flash" | "level">): URLSearchParams {
  const params = new URLSearchParams(encodeState({ moves }));
  setVariant(params, { flash, level });
  return params;
}

/** Where a recorded solve lands: the solved board, same moves, same variant. */
export function getSolveHref(
  action: Pick<SolveAction, "slug" | "moves" | "flash" | "level">,
): string {
  const query = getSolveParams(action).toString();
  return `/puzzles/${action.slug}${query ? `?${query}` : ""}`;
}

/**
 * Where a stored solve lands: the solved board, marked saved so it offers no
 * save again, and pioneer where the store gave it that.
 */
export function getSavedHref(
  action: Pick<SolveAction, "slug" | "moves" | "flash" | "level">,
  { isPioneer = false } = {},
): string {
  const params = getSolveParams(action);
  params.set("saved", "1");
  if (isPioneer) params.set("pioneer", "1");
  return `/puzzles/${action.slug}?${params}`;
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
  level,
}: Pick<SolveAction, "slug" | "flash" | "level">): string {
  return `/puzzles/${slug}${variantQuery({ flash, level })}`;
}

/** Where a solve that doesn't replay goes: the puzzle, with the error. */
export function getSolveErrorHref({
  slug,
  flash,
  level,
}: Pick<SolveAction, "slug" | "flash" | "level">): string {
  const params = new URLSearchParams({ error: "invalid solve" });
  setVariant(params, { flash, level });
  return `/puzzles/${slug}?${params}`;
}
