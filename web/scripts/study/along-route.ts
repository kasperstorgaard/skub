// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Richness and sameness along a route: per step, then per route. */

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
