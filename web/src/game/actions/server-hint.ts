import { getHintHref, type HintAction } from "@/game/actions/hint.ts";
import { getNoHintReason, getStartHint, toHint } from "@/game/hint.ts";
import {
  derivePlayRules,
  derivePlayState,
  type PlayState,
} from "@/game/puzzle-state.ts";
import { getSolverErrorReason, solveSync } from "@/game/solver.ts";
import type { Board, Move, Puzzle } from "@/game/types.ts";
import { getHintNoneHref, getHintResultHref } from "@/game/url.ts";

/**
 * The server's solve budget, for hints without JS: 200k states on a board of
 * five pieces or fewer, scaled down as pieces grow (each costs time on every
 * state). A state is about 31 bytes, so 200k is ~6 MB (~10 MB while the arrays
 * double) of a Worker's 128 MB, and ~55 ms of CPU. The browser's 3M is for the
 * Worker, not here.
 */
export const SERVER_HINT_MAX_STATES = 200_000;
const PIECE_STATES = SERVER_HINT_MAX_STATES * 5;

/** Above this many pieces nothing is solved here: Nis (15) and Ulf (28) find nothing in budget. */
export const SERVER_HINT_MAX_PIECES = 12;

/** The solution from this board, or nothing when the search gives up or finds none. */
function solveOrNothing(board: Board, maxStates: number): Move[] | undefined {
  try {
    return solveSync(board, { maxStates });
  } catch (error) {
    if (getSolverErrorReason(error) === "failed") throw error;
  }
}

/** The hint found by solving here, or nothing on a board too big or too far out. */
function solveHint(
  { board, moves }: Pick<PlayState, "board" | "moves">,
  minMoves: number,
  maxStates: number,
): { move: Move; left: number } | undefined {
  const pieces = board.pieces.length;
  if (pieces > SERVER_HINT_MAX_PIECES) return undefined;
  const budget = Math.min(maxStates, Math.floor(PIECE_STATES / pieces));
  const hint = toHint(solveOrNothing(board, budget), moves.length, minMoves);
  return hint && { move: hint.move, left: hint.remaining };
}

/**
 * Where a hint spend lands without JS: the same board, solved here with a
 * small budget unless the puzzle's starts hold the move; or marked "no hint"
 * when there is none to find. The same request always lands the same.
 */
export function getServerHintHref(
  action: HintAction,
  puzzle: Pick<
    Puzzle,
    "board" | "flashStart" | "mediumStart" | "easyStart" | "minMoves"
  >,
  maxStates = SERVER_HINT_MAX_STATES,
): string {
  const base = new URL(getHintHref(action), "https://skub.app");
  const play: PlayState = derivePlayState(base, puzzle);
  const { start, minMoves } = derivePlayRules(puzzle, play);

  // The dialog already says why, from the board
  if (getNoHintReason(start, play.moves)) return getHintHref(action);

  const hint =
    getStartHint(puzzle, play) ?? solveHint(play, minMoves, maxStates);
  const landing = hint
    ? getHintResultHref(base.href, hint)
    : getHintNoneHref(base.href);
  const { pathname, search } = new URL(landing);
  return pathname + search;
}

/**
 * Where a hint post lands, and whether it spends the hint. Only a hint that was
 * found is spent: one the browser posted, or one solved here. Posting again
 * lands the same.
 */
export function getHintLanding(
  action: HintAction,
  puzzle: Pick<
    Puzzle,
    "board" | "flashStart" | "mediumStart" | "easyStart" | "minMoves"
  >,
  maxStates = SERVER_HINT_MAX_STATES,
): { href: string; spent: boolean } {
  if (action.hint) return { href: getHintHref(action), spent: true };

  const href = getServerHintHref(action, puzzle, maxStates);
  return {
    href,
    spent: new URL(href, "https://skub.app").searchParams.has("hint_move"),
  };
}
