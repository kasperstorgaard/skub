import { type Signal, useComputed, useSignalEffect } from "@preact/signals";

import { isReadyToSolve, validateBoard } from "@/game/board.ts";
import { type SolveState } from "@/game/solver.ts";
import type { Puzzle } from "@/game/types.ts";
import { SolveFailed, solveInWorker } from "@/lib/solver-client.ts";

type Props = {
  puzzle: Signal<Puzzle>;
  solveState: Signal<SolveState | undefined>;
  /** Short hashes of the shipped boards, which are refused. */
  corpus: string[];
};

/** Long enough that a board mid-edit isn't solved on every change. */
const DEBOUNCE_MS = 2000;
const SOLVE_TIMEOUT_MS = 60_000;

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

/**
 * Solves the board as it's built, in a Web Worker: the length lands on the
 * puzzle as `minMoves`, progress and errors in `solveState`. Renders nothing.
 */
export function EditorSolver({ puzzle, solveState, corpus }: Props) {
  const boardSignal = useComputed(() => puzzle.value.board);
  const countSignal = useComputed(() => puzzle.value.minMoves);

  useSignalEffect(() => {
    const board = boardSignal.value;
    const minMoves = countSignal.value;
    solveState.value = undefined;

    // A count already on the draft came from a solve; edits clear it.
    if (minMoves) return;
    // No puck or destination yet: unfinished, not an error.
    if (!isReadyToSolve(board)) return;

    const invalid = getInvalid(board);
    if (invalid) {
      solveState.value = invalid;
      return;
    }

    solveState.value = { type: "waiting" };
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const moves = await solveInWorker(board, {
          signal: controller.signal,
          timeoutMs: SOLVE_TIMEOUT_MS,
          corpus,
          onProgress: (depth) => {
            solveState.value = { type: "solving", depth };
          },
        });
        puzzle.value = { ...puzzle.value, minMoves: moves.length };
      } catch (err) {
        if (controller.signal.aborted) return;
        solveState.value = toFailure(err);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  });

  return null;
}
