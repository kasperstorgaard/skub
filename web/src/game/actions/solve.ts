import { isValidSolution, resolveMoves } from "@/game/board.ts";
import { getLevelStart } from "@/game/level-start.ts";
import type { Level } from "@/game/levels.ts";
import { parsePlayerName } from "@/game/player-name.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import {
  encodeState,
  getLevelParam,
  levelQuery,
  setLevel,
} from "@/game/url.ts";

/** A solve as the request carries it: everything the server needs. */
export type SolveAction = {
  slug: string;
  /** Made by the client, so a redelivered solve is the same solve. */
  id: string;
  name: string;
  /** The moves played, after the level's start when one is on. */
  moves: Move[];
  /** A lower level's board. */
  level: Level | null;
};

/**
 * The solve a form post carries: `id`, `moves` (JSON) and optional `name`
 * fields, and the level from the URL's `?level=`. Malformed fields throw.
 */
export function parseSolve(
  slug: string,
  form: FormData,
  url: URL,
): SolveAction {
  const id = form.get("id")?.toString() ?? "";
  if (!id) throw new Error("Solve without an id");

  const moves: Move[] = JSON.parse(form.get("moves")?.toString() ?? "");
  const name = parsePlayerName(form.get("name")?.toString() ?? "");

  return {
    slug,
    id,
    name,
    moves,
    level: getLevelParam(url.searchParams),
  };
}

/**
 * The whole solve, level start first, when the moves replay to a solved board;
 * otherwise `null`.
 */
export function getSolveMoves(
  action: Pick<SolveAction, "moves" | "level">,
  puzzle: Pick<Puzzle, "board" | "mediumStart" | "easyStart">,
): Move[] | null {
  const moves = [...getLevelStart(puzzle, action.level), ...action.moves];
  try {
    return isValidSolution(resolveMoves(puzzle.board, moves)) ? moves : null;
  } catch {
    return null;
  }
}

function getSolveParams({
  moves,
  level,
}: Pick<SolveAction, "moves" | "level">): URLSearchParams {
  const params = new URLSearchParams(encodeState({ moves }));
  setLevel(params, level);
  return params;
}

/** Where a recorded solve lands: the solved board, same moves, same level. */
export function getSolveHref(
  action: Pick<SolveAction, "slug" | "moves" | "level">,
): string {
  const query = getSolveParams(action).toString();
  return `/puzzles/${action.slug}${query ? `?${query}` : ""}`;
}

/**
 * Where a stored solve lands: the solved board, marked saved so it offers no
 * save again, and pioneer where the store gave it that.
 */
export function getSavedHref(
  action: Pick<SolveAction, "slug" | "moves" | "level">,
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

/** Where a solve posts: the puzzle, with the level. */
export function getSolvePostHref({
  slug,
  level,
}: Pick<SolveAction, "slug" | "level">): string {
  return `/puzzles/${slug}${levelQuery(level)}`;
}

/** Where a solve that doesn't replay goes: the puzzle, with the error. */
export function getSolveErrorHref({
  slug,
  level,
}: Pick<SolveAction, "slug" | "level">): string {
  const params = new URLSearchParams({ error: "invalid solve" });
  setLevel(params, level);
  return `/puzzles/${slug}?${params}`;
}
