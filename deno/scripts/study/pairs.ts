/**
 * Which pairs to ask about next. A pick between two boards the ranking already
 * separates tells little, so most pairs are close neighbours in the current
 * ranking, weighted toward boards with few picks; a few far pairs anchor the
 * ends. Pairs never cross a board family (plain / holes / portals): a hole
 * board judged against a plain one measures the mechanic, not the puzzle.
 * Pairs never stay inside an edit family (`lilli-d` / `lilli-e`) either: a pick
 * between two edits of one board measures the edit, not the ranking.
 */
import type { Ranked } from "./rank.ts";
import { type BoardRef, pairKey, type Pick } from "#/game/comparison.ts";

export type Family = "plain" | "holes" | "portals";

export type PoolEntry = {
  ref: BoardRef;
  family: Family;
  /** Edit family, when the slug alone doesn't give it. */
  lineage?: string;
};

/** The slug without source or edit suffix: `c:lilli-d` is `lilli`. */
export function editFamily(ref: BoardRef) {
  return ref.slice(2).replace(/-[a-z]$/, "");
}

type Options = {
  size: number;
  /** Share of pairs drawn far apart in the ranking, to anchor its ends. */
  anchorShare?: number;
  /** How many ranks apart a neighbour pair may be. */
  window?: number;
  random?: () => number;
};

export function selectPairs(
  pool: PoolEntry[],
  ranking: Map<BoardRef, Ranked>,
  picks: Pick[],
  { size, anchorShare = 0.1, window = 3, random = Math.random }: Options,
): { a: BoardRef; b: BoardRef }[] {
  const asked = new Set(picks.map(pairKey));
  const used = new Set<BoardRef>();
  const chosen: { a: BoardRef; b: BoardRef }[] = [];

  const lineages = new Map(
    pool.map((entry) => [entry.ref, entry.lineage ?? editFamily(entry.ref)]),
  );

  const families = new Map<Family, BoardRef[]>();
  for (const entry of pool) {
    const list = families.get(entry.family) ?? [];
    list.push(entry.ref);
    families.set(entry.family, list);
  }
  for (const list of families.values()) {
    list.sort((x, y) => ranking.get(x)!.score - ranking.get(y)!.score);
  }

  const take = (a: BoardRef, b: BoardRef) => {
    // Sides at random, so a habit of favouring one side washes out.
    chosen.push(random() < 0.5 ? { a, b } : { a: b, b: a });
    asked.add(pairKey({ a, b }));
    used.add(a);
    used.add(b);
  };

  // Neighbours: the closer in score and the less picked, the more informative.
  type Scored = { a: BoardRef; b: BoardRef; value: number };
  const neighbours: Scored[] = [];
  for (const list of families.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let k = 1; k <= window && i + k < list.length; k++) {
        const a = list[i];
        const b = list[i + k];
        if (lineages.get(a) === lineages.get(b)) continue;
        if (asked.has(pairKey({ a, b }))) continue;
        const ra = ranking.get(a)!;
        const rb = ranking.get(b)!;
        const value = (ra.uncertainty + rb.uncertainty) *
          Math.exp(-Math.abs(ra.score - rb.score)) *
          // Jitter so equal-looking boards don't always pair the same way.
          (0.75 + 0.5 * random());
        neighbours.push({ a, b, value });
      }
    }
  }
  neighbours.sort((x, y) => y.value - x.value);

  const anchors = Math.round(size * anchorShare);
  for (const { a, b } of neighbours) {
    if (chosen.length >= size - anchors) break;
    if (used.has(a) || used.has(b)) continue;
    take(a, b);
  }

  // Anchors: a board against one from the far side of its family's ranking.
  const lists = [...families.values()].filter((list) => list.length >= 8);
  for (let tries = 0; chosen.length < size && tries < size * 20; tries++) {
    if (!lists.length) break;
    const list = lists[Math.floor(random() * lists.length)];
    const quarter = Math.floor(list.length / 4);
    const low = list[Math.floor(random() * quarter)];
    const high = list[list.length - 1 - Math.floor(random() * quarter)];
    if (used.has(low) || used.has(high)) continue;
    if (lineages.get(low) === lineages.get(high)) continue;
    if (asked.has(pairKey({ a: low, b: high }))) continue;
    take(low, high);
  }

  // Shuffled, so the anchors don't all come at the end.
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  return chosen;
}
