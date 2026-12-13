/**
 * The reference ranking behind pairwise picks: a margin-aware Bradley–Terry
 * stand-in, fitted as ridge-regularized least squares. Each pick says
 * `score(b) - score(a) ≈ margin`; boards with few picks stay near their prior.
 *
 * Least squares rather than a logistic fit because the margins are already
 * graded (-2..2) and ties are real answers, and because it stays stable on
 * the very sparse early data where a logistic fit runs off to infinity.
 */
import type { BoardRef, Pick } from "#/game/comparison.ts";

/** How hard boards are held to their prior; ~ one pick's worth of evidence. */
export const PRIOR_WEIGHT = 0.5;

export type Ranked = {
  ref: BoardRef;
  score: number;
  /** Picks this board took part in (skips excluded). */
  picks: number;
  /** Rough spread on the score: shrinks as picks accumulate. */
  uncertainty: number;
};

/** Fits scores to picks, starting from (and shrinking toward) `prior`. */
export function fitRanking(
  prior: Map<BoardRef, number>,
  picks: Pick[],
  { iterations = 200, priorWeight = PRIOR_WEIGHT } = {},
): Map<BoardRef, Ranked> {
  const judged = picks.filter((pick) =>
    pick.margin != null && prior.has(pick.a) && prior.has(pick.b)
  );

  const score = new Map(prior);
  const byBoard = new Map<BoardRef, { other: BoardRef; offset: number }[]>();
  for (const pick of judged) {
    const margin = pick.margin!;
    // b ≈ a + margin, a ≈ b - margin
    push(byBoard, pick.b, { other: pick.a, offset: margin });
    push(byBoard, pick.a, { other: pick.b, offset: -margin });
  }

  // Gauss–Seidel: each board moves to the weighted mean its picks and its
  // prior ask for. Converges fast on graphs this size.
  for (let i = 0; i < iterations; i++) {
    for (const [ref, links] of byBoard) {
      let total = priorWeight * prior.get(ref)!;
      for (const { other, offset } of links) {
        total += score.get(other)! + offset;
      }
      score.set(ref, total / (priorWeight + links.length));
    }
  }

  const ranked = new Map<BoardRef, Ranked>();
  for (const [ref, value] of score) {
    const count = byBoard.get(ref)?.length ?? 0;
    ranked.set(ref, {
      ref,
      score: value,
      picks: count,
      uncertainty: 1 / Math.sqrt(priorWeight + count),
    });
  }
  return ranked;
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
