import { type Signal, useComputed, useSignalEffect } from "@preact/signals";

import { isReadyToSolve, validateBoard } from "@/game/board.ts";
import { type SolveState } from "@/game/solver.ts";
import type { Board, Move, Puzzle } from "@/game/types.ts";
import { SolveFailed, solveInWorker } from "@/lib/solver-client.ts";

/** A solution, and the exact board it was solved for. */
export type EditorSolution = { board: Board; moves: Move[] };

type Props = {
  puzzle: Signal<Puzzle>;
  solveState: Signal<SolveState | undefined>;
  /** The last solution found, kept for drawing on the board. */
  solution: Signal<EditorSolution | null>;
};

/** Long enough that a board mid-edit isn't solved on every change. */
const DEBOUNCE_MS = 2000;
const EDITOR_SOLVE_TIMEOUT_MS = 60_000;
const EDITOR_PHONE_MAX_STATES = 500_000;

function getInvalid(board: Puzzle["board"]): SolveState | undefined {
  try {
    validateBoard(board);
  } catch (err) {
    return {
      type: "error",
      reason: "invalid",
      message: err instanceof Error ? err.message : "Invalid board",
    };
  }
}

function toFailure(err: unknown): SolveState {
  return {
    type: "error",
    reason: err instanceof SolveFailed ? err.reason : "failed",
    message: err instanceof Error ? err.message : "Solve failed",
  };
}

async function solveBoard(
  { puzzle, solveState, solution }: Props,
  board: Board,
  signal: AbortSignal,
) {
  try {
    const moves = await solveInWorker(board, {
      signal,
      timeoutMs: EDITOR_SOLVE_TIMEOUT_MS,
      phoneMaxStates: EDITOR_PHONE_MAX_STATES,
      onProgress: (depth) => {
        solveState.value = { type: "solving", depth };
      },
    });
    solution.value = { board, moves };
    solveState.value = undefined;
    if (puzzle.value.minMoves !== moves.length) {
      puzzle.value = { ...puzzle.value, minMoves: moves.length };
    }
  } catch (err) {
    if (signal.aborted) return;
    solveState.value = toFailure(err);
  }
}

/**
 * Solves the board as it's built, in a Web Worker: the length lands on the
 * puzzle as `minMoves`, the moves in `solution`, progress and errors in
 * `solveState`. Renders nothing.
 */
export function EditorSolver(props: Props) {
  const { puzzle, solveState, solution } = props;
  const boardSignal = useComputed(() => puzzle.value.board);
  const countSignal = useComputed(() => puzzle.value.minMoves);

  useSignalEffect(() => {
    const board = boardSignal.value;
    const minMoves = countSignal.value;
    solveState.value = undefined;

    // A draft's count arrives without its moves: those are solved again for the overlay.
    if (minMoves && solution.peek()?.board === board) return;
    // No puck or destination yet: unfinished, not an error.
    if (!isReadyToSolve(board)) return;

    const invalid = getInvalid(board);
    if (invalid) {
      solveState.value = invalid;
      return;
    }

    solveState.value = { type: "waiting" };
    const controller = new AbortController();

    const timer = setTimeout(
      () => solveBoard(props, board, controller.signal),
      minMoves ? 0 : DEBOUNCE_MS,
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  });

  return null;
}
