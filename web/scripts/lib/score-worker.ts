// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * One board's solve output, free of anything calibration-dependent: composites
 * are derived from `routes`/`ctx` by the caller, so a `CALIBRATION` change never
 * invalidates a cached solve. Run as a subprocess by `solve-boards.ts`.
 */
import { readFileSync } from "node:fs";

import { parsePuzzle } from "../../src/game/parser.ts";
import {
  type BoundCtx,
  type Metrics,
  scoreBoard,
} from "../../src/game/scoring.ts";
import { solveExhaustiveSync } from "../../src/game/solver.ts";

export type SolvedBoard = {
  slug: string;
  difficulty: string;
  minMoves: number;
  ctx: BoundCtx;
  /** Per distinct solution, in `scoreBoard` order. */
  routes: Metrics[];
  ms: number;
};

function solveBoardFile(path: string): SolvedBoard {
  const puzzle = parsePuzzle(readFileSync(path, "utf8"));
  const started = performance.now();
  // Overshoot powers the isolation metrics, offline only.
  const result = solveExhaustiveSync(puzzle.board, {
    maxDepth: 15,
    overshoot: 2,
  });
  const scored = scoreBoard(puzzle.board, result);

  return {
    slug: puzzle.slug,
    difficulty: puzzle.difficulty,
    minMoves: result.minMoves,
    ctx: {
      minMoves: result.minMoves,
      blockers: puzzle.board.pieces.filter((p) => p.type === "blocker").length,
    },
    routes: scored.perSolution.map((solution) => solution.metrics),
    ms: Math.round(performance.now() - started),
  };
}

console.log(JSON.stringify(solveBoardFile(process.argv[2])));
