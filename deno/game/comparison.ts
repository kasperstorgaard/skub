/**
 * Pairwise comparison of boards: two boards side by side, judged on how good a
 * puzzle each is, with a margin. The picks are the reference ranking a puzzle
 * scorer is checked against. Shapes and pure helpers only; disk access lives in
 * `game/comparison-store.ts`.
 */
import { deduplicateSolutions, isPaddedOptimal } from "#/game/scoring.ts";
import {
  enumerateSolutions,
  firstSolutionFrom,
  solveExhaustiveSync,
} from "#/game/solver.ts";
import { encodeMoves, getCanonicalMoveKey } from "#/game/strings.ts";
import type { Board } from "#/game/types.ts";

/**
 * Which board a side shows: a corpus puzzle (`p:`) or a stored candidate
 * (`c:`). Prefixed because a promoted candidate and its puzzle share a slug.
 */
export type BoardRef = `p:${string}` | `c:${string}`;

const REF_PATTERN = /^[pc]:[a-z0-9-]+$/;

/** A ref from untrusted input, or null when it isn't one. */
export function parseRef(value: unknown): BoardRef | null {
  return typeof value === "string" && REF_PATTERN.test(value)
    ? value as BoardRef
    : null;
}

/**
 * How much better one side is: -2 (A much better) to 2 (B much better), 0 for
 * equal. A skip is a pick with no margin: seen, but not judgeable.
 */
export type Margin = -2 | -1 | 0 | 1 | 2;

export const MARGIN_LABELS: Record<Margin, string> = {
  [-2]: "A ≫",
  [-1]: "A >",
  0: "=",
  1: "B >",
  2: "B ≫",
};

/** A margin from untrusted input, or null when it isn't one. */
export function parseMargin(value: unknown): Margin | null {
  // Number("") and Number(null) are 0, which would read a missing field as =.
  if (typeof value !== "string" || !value.trim()) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= -2 && number <= 2
    ? number as Margin
    : null;
}

/** One judgement, as a line of `picks.jsonl`. */
export type Pick = {
  a: BoardRef;
  b: BoardRef;
  /** Null for a skip. */
  margin: Margin | null;
  batch?: string;
  at: string;
};

/**
 * The routes a side can show: every distinct optimal solution, then the
 * genuine ones at optimal + 1 (not an optimal route padded with a spare move).
 * Encoded moves, so a batch file stays readable and a route is a URL away.
 */
export type BoardRoutes = {
  minMoves: number;
  optimal: string[];
  near: string[];
};

/** A queued run of pairs, written by `scripts/study/compare-batch.ts`. */
export type Batch = {
  id: string;
  createdAt: string;
  pairs: { a: BoardRef; b: BoardRef }[];
  /** Routes per ref, solved when the batch was made so pages load instantly. */
  routes: Record<string, BoardRoutes>;
};

/** Distinct routes per side; past this the list stops being readable. */
const MAX_ROUTES = 12;

/**
 * Solves a board for its comparison routes. Seconds on a branchy board, which
 * is why batches carry them precomputed; a direct link pays it per request.
 */
export function comparisonRoutes(
  board: Board,
  options: { maxStates?: number } = {},
): BoardRoutes {
  const result = solveExhaustiveSync(board, {
    overshoot: 1,
    maxStates: options.maxStates,
  });
  const optimal = deduplicateSolutions(enumerateSolutions(result.dag));
  const optimalKeys = new Set(optimal.map(getCanonicalMoveKey));

  const seen = new Set<string>();
  const near = [];
  for (const goal of result.nearDag.goals) {
    const route = firstSolutionFrom(result.nearDag, goal);
    if (route.length !== result.minMoves + 1) continue;
    const key = getCanonicalMoveKey(route);
    if (seen.has(key)) continue;
    seen.add(key);
    if (isPaddedOptimal(route, optimalKeys)) continue;
    near.push(route);
  }

  return {
    minMoves: result.minMoves,
    optimal: optimal.slice(0, MAX_ROUTES).map(encodeMoves),
    near: near.slice(0, Math.max(0, MAX_ROUTES - optimal.length)).map(
      encodeMoves,
    ),
  };
}

/** The index of the first pair in a batch not yet picked, or null when done. */
export function nextPairIndex(
  batch: Batch,
  picks: Pick[],
  from = 0,
): number | null {
  const done = new Set(
    picks.filter((pick) => pick.batch === batch.id).map(pairKey),
  );
  for (let i = from; i < batch.pairs.length; i++) {
    if (!done.has(pairKey(batch.pairs[i]))) return i;
  }
  for (let i = 0; i < from; i++) {
    if (!done.has(pairKey(batch.pairs[i]))) return i;
  }
  return null;
}

/** How many of a batch's pairs have a pick. */
export function batchProgress(
  batch: Batch,
  picks: Pick[],
): { done: number; total: number } {
  const done = new Set(
    picks.filter((pick) => pick.batch === batch.id).map(pairKey),
  );
  return {
    done: batch.pairs.filter((pair) => done.has(pairKey(pair))).length,
    total: batch.pairs.length,
  };
}

/** Order-independent identity of a pair. */
export function pairKey({ a, b }: { a: BoardRef; b: BoardRef }): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
