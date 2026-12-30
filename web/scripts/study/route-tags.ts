// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** The route-tag test: route kinds and a per-board sign test. */
import type { SolutionTag } from "../../src/game/candidates.ts";

export type RouteKind =
  | "interesting-only"
  | "boring-only"
  | "mixed"
  | "untagged"
  | "other";

export function routeKind(tags: readonly SolutionTag[]): RouteKind {
  if (!tags.length) return "untagged";

  const interesting = tags.includes("interesting");
  const boring = tags.includes("boring");
  if (interesting && boring) return "mixed";
  if (interesting) return "interesting-only";
  return boring ? "boring-only" : "other";
}

// Means of equal values can differ in the last float digits.
const EPSILON = 1e-9;

/** One-sided binomial: the chance of at least `right` of `n` fair trials. */
function tail(right: number, n: number) {
  let term = 0.5 ** n;
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    if (k >= right) sum += term;
    term *= (n - k) / (k + 1);
  }
  return sum;
}

/** A tie counts as a miss. */
export function signTest(pairs: readonly { higher: number; lower: number }[]) {
  let right = 0;
  let wrong = 0;
  let ties = 0;

  for (const { higher, lower } of pairs) {
    if (Math.abs(higher - lower) < EPSILON) ties++;
    else if (higher > lower) right++;
    else wrong++;
  }

  return { right, wrong, ties, p: tail(right, pairs.length) };
}

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** Sign test over every board that has a route of both kinds. */
export function compare<
  Board extends {
    slug: string;
    routes: readonly { tags: readonly SolutionTag[] }[];
  },
>(
  boards: readonly Board[],
  measure: (route: Board["routes"][number], board: Board) => number,
  {
    higher,
    lower,
    without,
  }: { higher: RouteKind; lower: RouteKind; without?: SolutionTag },
) {
  const values = boards.flatMap((board) => {
    const all: readonly Board["routes"][number][] = board.routes;
    const routes = without
      ? all.filter((route) => !route.tags.includes(without))
      : all;
    const side = (kind: RouteKind) =>
      routes
        .filter((route) => routeKind(route.tags) === kind)
        .map((route) => measure(route, board));
    const high = side(higher);
    const low = side(lower);
    if (!high.length || !low.length) return [];

    return [{ slug: board.slug, higher: mean(high), lower: mean(low) }];
  });

  return { ...signTest(values), boards: values };
}
