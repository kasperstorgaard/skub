import type { Analysis } from "@/game/candidate-review.ts";
import { toStoredScoring } from "@/game/candidates.ts";
import { computeMetrics, scoreBoard } from "@/game/scoring.ts";
import { solveExhaustiveSync } from "@/game/solver.ts";
import type { Board } from "@/game/types.ts";

/** BFS state budget: generous but bounded, as this runs inside a request. */
const ANALYSIS_MAX_STATES = 4_000_000;

/** Solves the board with overshoot, so the isolation advisories are measured too, and scores every route. Throws when it can't be solved. */
export function analyseBoard(board: Board): Analysis {
  const result = solveExhaustiveSync(board, {
    overshoot: 2,
    maxStates: ANALYSIS_MAX_STATES,
  });
  return {
    minMoves: result.minMoves,
    scoring: toStoredScoring(
      scoreBoard(board, result),
      computeMetrics(board, result),
    ),
  };
}
