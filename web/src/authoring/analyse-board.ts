import {
  type Analysis,
  deduplicateSolutions,
} from "@/game/candidate-review.ts";
import { enumerateSolutions, solveExhaustiveSync } from "@/game/solver.ts";
import { encodeMoves } from "@/game/strings.ts";
import type { Board } from "@/game/types.ts";

/** BFS state budget: generous but bounded, as this runs inside a request. */
const ANALYSIS_MAX_STATES = 4_000_000;

/** Every distinct optimal solution of the board. Throws when it can't be solved. */
export function analyseBoard(board: Board): Analysis {
  const result = solveExhaustiveSync(board, {
    maxStates: ANALYSIS_MAX_STATES,
  });
  const solutions = deduplicateSolutions(enumerateSolutions(result.dag));
  return { minMoves: result.minMoves, solutions: solutions.map(encodeMoves) };
}
