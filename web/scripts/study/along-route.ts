// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Richness, sameness and the moves that matter along a route. */
import type { Move } from "../../src/game/types.ts";
import { mustPrecede } from "./dependency.ts";

/** A solution kept at a step; `route` is false for a variation of one. */
export type Kept = { length: number; route: boolean };

/** Counts by moves over the remaining optimum, +0 to +3. */
export type Step = { solutions: number[]; routes: number[] };

const EXCESS = 4;

export function stepCounts(kept: readonly Kept[], remaining: number): Step {
  const solutions = Array.from({ length: EXCESS }, () => 0);
  const routes = Array.from({ length: EXCESS }, () => 0);
  for (const { length, route } of kept) {
    solutions[length - remaining]++;
    if (route) routes[length - remaining]++;
  }
  return { solutions, routes };
}

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
const mean = (values: number[]) => sum(values) / values.length;

/** Variations per route among the given excess lengths; null with no route. */
function variationsPerRoute(step: Step, from: number, to: number) {
  const routes = sum(step.routes.slice(from, to));
  if (!routes) return null;
  return (sum(step.solutions.slice(from, to)) - routes) / routes;
}

export function routeMeasures(steps: readonly Step[]) {
  const routes = steps.map((step) => sum(step.routes));
  // A step whose search found nothing has no ratio; it is left out.
  const perRoute = (from: number, to: number) => {
    const values = steps.flatMap(
      (step) => variationsPerRoute(step, from, to) ?? [],
    );
    return values.length ? mean(values) : null;
  };

  return {
    richness: mean(routes.map((n) => Math.log(1 + n))),
    /** At +0 and +1. */
    sameness: perRoute(0, 2),
    minRoutes: Math.min(...routes),
    /** At +2 and +3. */
    longerVariations: perRoute(2, 4),
  };
}

/** The moves no other move of the solution must precede. */
export function openingMoves(
  graph: Parameters<typeof mustPrecede>[0],
  moves: Move[],
) {
  const before = mustPrecede(graph);
  return moves.filter((_, i) => moves.every((__, j) => !before(j, i)));
}

/** Distinct first moves of the solutions at most +0, +1, +2 and +3 over. */
export function firstMoveCounts(
  kept: readonly { length: number; firstMoves: string[] }[],
  remaining: number,
) {
  return Array.from({ length: EXCESS }, (_, excess) => {
    const within = kept.filter((s) => s.length <= remaining + excess);
    return new Set(within.flatMap((s) => s.firstMoves)).size;
  });
}
