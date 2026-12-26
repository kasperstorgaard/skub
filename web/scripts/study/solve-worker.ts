// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Solves one puzzle file and writes its solutions to `outPath`. Run as a
 * subprocess by `pool.ts`, so a branchy board takes down only itself.
 */
import { readFileSync, renameSync, writeFileSync } from "node:fs";

import { parsePuzzle } from "../../src/game/parser.ts";
import { solveExhaustiveSync } from "../../src/game/solver.ts";
import { encodeMoves } from "../../src/game/strings.ts";
import { walkSolutions } from "./solutions.ts";
import { stopEvents } from "./stop-events.ts";

const OPTIMAL_CAP = 20_000;
const NEAR_CAP = 5_000;

export type Solved = {
  minMoves: number;
  /** Every optimal move sequence, orderings included. */
  optimal: string[];
  optimalCapped: boolean;
  /**
   * Optimal+1 solutions, but only those ending in a state no optimal-length
   * search reaches (the solver's `nearDag`). Not the full optimal+1 set.
   */
  near: string[];
  nearCapped: boolean;
  /** False when the state limit cut the optimal+1 depth short. */
  nearSearched: boolean;
  ms: number;
};

function solveFile(path: string): Solved {
  const { board } = parsePuzzle(readFileSync(path, "utf8"));
  const started = performance.now();
  const result = solveExhaustiveSync(board, { overshoot: 1 });

  const optimal = walkSolutions(result.dag, OPTIMAL_CAP);
  const nearSearched = result.searchedDepth > result.minMoves;
  const near = walkSolutions(result.nearDag, NEAR_CAP);
  // Drop paths that had already solved the board before their last move.
  const late = near.solutions.filter((moves) =>
    stopEvents(board, moves)
      .slice(0, -1)
      .every((event) => event.pieceType !== "puck" || !event.onTarget),
  );

  return {
    minMoves: result.minMoves,
    optimal: optimal.solutions.map(encodeMoves),
    optimalCapped: optimal.capped,
    near: late.map(encodeMoves),
    nearCapped: near.capped,
    nearSearched,
    ms: Math.round(performance.now() - started),
  };
}

const [path, outPath] = process.argv.slice(2);
// Renamed into place, so a killed worker leaves no half-written cache entry.
writeFileSync(`${outPath}.tmp`, JSON.stringify(solveFile(path)));
renameSync(`${outPath}.tmp`, outPath);
