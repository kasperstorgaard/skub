// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * How much of one solution is found in another, moves compared as multisets:
 * detour detection.
 */
import type { Board, Move, Position } from "../../src/game/types.ts";

const cellKey = ({ x, y }: Position) => `${x},${y}`;

/**
 * One key per move, naming the piece by where it started: `move` keys hold the
 * slide, `landing` keys only where it came to rest.
 */
export function moveKeys<T extends Pick<Board, "pieces">>(
  board: T,
  moves: Move[],
) {
  const standing = new Map(
    board.pieces.map((p) => [cellKey(p), `${p.type}@${cellKey(p)}`]),
  );
  const move: string[] = [];
  const landing: string[] = [];

  for (const [from, to] of moves) {
    const piece = standing.get(cellKey(from));
    standing.delete(cellKey(from));
    standing.set(cellKey(to), piece!);
    move.push(`${piece}:${cellKey(from)}>${cellKey(to)}`);
    landing.push(`${piece}:${cellKey(to)}`);
  }

  return { move, landing };
}

/** Size of the multiset intersection. */
export function shared(a: string[], b: string[]) {
  const left = new Map<string, number>();
  for (const key of b) left.set(key, (left.get(key) ?? 0) + 1);

  let count = 0;
  for (const key of a) {
    const n = left.get(key);
    if (!n) continue;
    left.set(key, n - 1);
    count++;
  }
  return count;
}

/**
 * `share`: how much of the solution is borrowed from a reference.
 * `cover`: how much of a reference the solution contains.
 */
export type Side = "share" | "cover";

/** The highest overlap with any reference, 0 to 1. */
export function overlap(
  solution: string[],
  references: string[][],
  side: Side,
) {
  return references.reduce((best, reference) => {
    const size = side === "share" ? solution.length : reference.length;
    return Math.max(best, shared(solution, reference) / size);
  }, 0);
}

/** Solutions as move ids and bit sets, a repeated key getting one per repeat. */
function encode(solutions: string[][]) {
  const ids = new Map<string, number>();
  const coded = solutions.map((solution) => {
    const seen = new Map<string, number>();
    return solution.map((key) => {
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      const name = `${key}#${n}`;
      let id = ids.get(name);
      if (id === undefined) ids.set(name, (id = ids.size));
      return id;
    });
  });
  return { coded, words: Math.ceil(ids.size / 32) };
}

/**
 * Which solutions are routes of their own: shortest first, ties in input order,
 * each counts unless it overlaps one already counted by more than `threshold`.
 * The rest are variations of a route.
 */
export function distinct(solutions: string[][], threshold: number, side: Side) {
  const { coded, words } = encode(solutions);
  const order = coded
    .map((_, i) => i)
    .toSorted((a, b) => coded[a].length - coded[b].length);
  const bits: Uint32Array[] = [];
  const lengths: number[] = [];
  const result = solutions.map(() => false);

  for (const i of order) {
    const moves = coded[i];
    let variation = false;
    for (let r = 0; r < bits.length && !variation; r++) {
      const size = side === "share" ? moves.length : lengths[r];
      // The fewest shared moves that are over the threshold.
      const needed = Math.floor(threshold * size + 1e-9) + 1;
      let count = 0;
      for (let m = 0; m < moves.length; m++) {
        if (count + moves.length - m < needed) break;
        const id = moves[m];
        count += (bits[r][id >>> 5] >>> (id & 31)) & 1;
        if (count === needed) {
          variation = true;
          break;
        }
      }
    }
    if (variation) continue;

    const set = new Uint32Array(words);
    for (const id of moves) set[id >>> 5] |= 1 << (id & 31);
    bits.push(set);
    lengths.push(moves.length);
    result[i] = true;
  }

  return result;
}
