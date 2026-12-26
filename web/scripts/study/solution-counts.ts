// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Canonical solution counts within twice the remaining moves, at each step of a
 * solution. Cached under `scoring/study/counts/`; uncached boards can take half a
 * minute and several GB each.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { encodeBoard, resolveMoves } from "../../src/game/board.ts";
import { encodeMoves } from "../../src/game/strings.ts";
import type { Board, Move } from "../../src/game/types.ts";
import { countSolutions } from "./canonical.ts";
import { measureGrowth } from "./growth.ts";
import { STUDY_DIR } from "./pool.ts";

const CACHE_DIR = join(STUDY_DIR, "counts");
// As in canonical-prototype.ts.
const LIMITS = { states: 4_000_000, nodes: 300_000, solutions: 10_000 };

export type Count = {
  irreducible: number;
  direct: number;
  /** The search stopped short of the budget, so the counts can only be higher. */
  lowerBound: boolean;
};

function count(board: Board, solution: Move[]): Count[] {
  const growth = measureGrowth(board, solution, LIMITS.states);

  return solution.map((_, k) => {
    const budget = 2 * (solution.length - k);
    const state = resolveMoves(board, solution.slice(0, k));
    const found = countSolutions(state, Math.min(budget, growth.complete - k), {
      distance: growth.distanceFrom,
      nodes: LIMITS.nodes,
      cap: LIMITS.solutions,
    });
    const last = found.levels.at(-1);

    // The optimal remainder is one solution even when the search saw none.
    return {
      irreducible: Math.max(1, last?.irreducible ?? 0),
      direct: Math.max(1, last?.direct ?? 0),
      lowerBound: found.capped || last?.length !== budget,
    };
  });
}

export function cachedCounts(board: Board, solution: Move[]): Count[] {
  const key = JSON.stringify([
    encodeBoard(board),
    encodeMoves(solution),
    LIMITS,
  ]);
  const path = join(
    CACHE_DIR,
    `${createHash("sha1").update(key).digest("hex")}.json`,
  );
  if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8"));

  const counts = count(board, solution);
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(path, JSON.stringify(counts));
  return counts;
}
