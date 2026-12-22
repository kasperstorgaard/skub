import { boardCanonicalHash, shortHash } from "@/game/scoring.ts";
import { getSolverErrorReason, solve } from "@/game/solver.ts";
import type { SolverEvent } from "@/game/solver.ts";
import type { Board } from "@/game/types.ts";

export type SolveRequest = {
  board: Board;
  maxStates: number;
  /** Short hashes of the shipped boards: the editor's board may not be one. */
  corpus?: string[];
};

self.onmessage = (e: MessageEvent<SolveRequest>) => {
  const { board, maxStates, corpus } = e.data;
  try {
    if (corpus?.includes(shortHash(boardCanonicalHash(board)))) {
      const event: SolverEvent = {
        type: "error",
        reason: "invalid",
        message: "That board already ships as a puzzle",
      };
      self.postMessage(event);
      return;
    }

    for (const event of solve(board, { maxStates })) {
      self.postMessage(event);
      if (event.type === "solution") return;
    }
  } catch (err) {
    const event: SolverEvent = {
      type: "error",
      reason: getSolverErrorReason(err),
      message: err instanceof Error ? err.message : "Solver failed",
    };
    self.postMessage(event);
  }
};
