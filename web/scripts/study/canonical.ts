// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Canonical solutions without useless moves: orderings of one move set count
 * once, and none may still solve the board with some of its moves dropped.
 */
import { COLS, GONE } from "../../src/game/board.ts";
import { getCanonicalMoveKey } from "../../src/game/strings.ts";
import type { Board, Move } from "../../src/game/types.ts";
import { at, slider, slotsOf } from "./growth.ts";

const cell = (index: number) => ({
  x: index % COLS,
  y: Math.floor(index / COLS),
});

const keyOf = (slots: Uint8Array) => String.fromCharCode(...slots);

function rules(board: Board) {
  const slide = slider(board);
  const holes = new Set(board.holes.map(at));
  const goal = at(board.destination!);
  const start = slotsOf(board, board.pieces.length);

  /** Whether the moves reach the goal, leaving out the ones in `dropped`. */
  const solves = (moves: number[][], dropped: Set<number>) => {
    const occupied = new Uint8Array(GONE + 1);
    for (const slot of start) occupied[slot] = 1;
    let puck = start[0];

    for (let i = 0; i < moves.length; i++) {
      if (dropped.has(i)) continue;
      const [from, to] = moves[i];
      if (!occupied[from]) return false;
      let d = 0;
      while (d < 4 && slide(from, d, occupied) !== to) d++;
      if (d === 4) return false;

      occupied[from] = 0;
      if (!holes.has(to)) occupied[to] = 1;
      if (from === puck) puck = to;
      if (puck === goal) return true;
    }
    return false;
  };

  return { slide, holes, goal, start, solves };
}

// Single moves, neighbours, any two of one piece, and runs of one piece's moves.
function droppable(moves: number[][]) {
  const own = new Map<number, number[]>();
  const pieceAt = new Map<number, number>();
  moves.forEach(([from, to], i) => {
    const piece = pieceAt.get(from) ?? from;
    pieceAt.delete(from);
    pieceAt.set(to, piece);
    own.set(piece, [...(own.get(piece) ?? []), i]);
  });

  const sets = moves.map((_, i) => [i]);
  for (let i = 0; i + 1 < moves.length; i++) sets.push([i, i + 1]);
  for (const indexes of own.values()) {
    for (let a = 0; a < indexes.length; a++) {
      for (let b = a + 1; b < indexes.length; b++) {
        sets.push([indexes[a], indexes[b]]);
        if (b - a > 1) sets.push(indexes.slice(a, b + 1));
      }
    }
  }
  return sets;
}

/**
 * Whether two moves of one piece could be a single slide, either when the first
 * was made or when the second was, and the rest still solves.
 */
function hasDetour(
  moves: number[][],
  solves: (moves: number[][], dropped: Set<number>) => boolean,
) {
  return moves.some(([from, to], i) => {
    // The same piece's next move starts where this one left it.
    const j = moves.findIndex((next, k) => k > i && next[0] === to);
    if (j === -1) return false;

    const merged = [from, moves[j][1]];
    return [i, j].some((slot) =>
      solves(
        moves.map((move, k) => (k === slot ? merged : move)),
        new Set([slot === i ? j : i]),
      ),
    );
  });
}

const codes = (moves: Move[]) => moves.map(([from, to]) => [at(from), at(to)]);

/** Whether the solution still solves the board with some moves left out. */
export function isPadded(board: Board, moves: Move[]) {
  const { solves } = rules(board);
  const coded = codes(moves);
  return droppable(coded).some((set) => solves(coded, new Set(set)));
}

export type Level = {
  /** Counts cover solutions of at most this many moves. */
  length: number;
  canonical: number;
  irreducible: number;
  /** Irreducible, and no detour that one slide would replace. */
  direct: number;
};

/**
 * Counts solutions length by length, so a search that runs out of nodes is
 * still exact up to its last level. No state is visited twice on a path.
 */
export function countSolutions(
  board: Board,
  maxLength: number,
  options: {
    /** Lower bound on the moves left from a state; prunes the search. */
    distance: (slots: Uint8Array) => number;
    nodes: number;
    cap: number;
    /** Sees every canonical solution, padded ones included. */
    onSolution?: (moves: Move[], irreducible: boolean, direct: boolean) => void;
  },
) {
  const { slide, holes, goal, start, solves } = rules(board);
  const size = start.length;
  const seen = new Set<string>();
  const irreducible: Move[][] = [];
  const levels: Level[] = [];
  let nodes = 0;
  let direct = 0;
  let capped = false;

  const search = (length: number) => {
    // A state reached by the same moves in another order leads to the same sets.
    const memo = new Set<string>();
    const onPath = new Set([keyOf(start)]);
    const path: number[][] = [];

    const walk = (slots: Uint8Array): boolean => {
      if (++nodes > options.nodes) return false;
      const occupied = new Uint8Array(GONE + 1);
      for (const slot of slots) occupied[slot] = 1;

      for (let piece = 0; piece < size; piece++) {
        const from = slots[piece];
        if (from === GONE) continue;

        for (let d = 0; d < 4; d++) {
          const to = slide(from, d, occupied);
          if (to < 0) continue;

          const child = slots.slice();
          child[piece] = holes.has(to) ? GONE : to;
          if (piece > 0) child.subarray(1).sort();
          const key = keyOf(child);
          if (onPath.has(key)) continue;

          const depth = path.length + 1;
          if (child[0] === goal) {
            if (depth !== length) continue;
            const moves = [...path, [from, to]].map(([a, b]): Move => [
              cell(a),
              cell(b),
            ]);
            const canonical = getCanonicalMoveKey(moves);
            if (seen.has(canonical)) continue;
            seen.add(canonical);
            const coded = codes(moves);
            const needed = !droppable(coded).some((set) =>
              solves(coded, new Set(set)),
            );
            const straight = needed && !hasDetour(coded, solves);
            options.onSolution?.(moves, needed, straight);
            if (needed) {
              irreducible.push(moves);
              if (straight) direct++;
              if (irreducible.length >= options.cap) {
                capped = true;
                return false;
              }
            }
            continue;
          }
          if (depth + options.distance(child) > length) continue;

          path.push([from, to]);
          const visit = `${key}|${path
            .map(([a, b]) => a * 65 + b)
            .toSorted((a, b) => a - b)
            .join(",")}`;
          if (!memo.has(visit)) {
            memo.add(visit);
            onPath.add(key);
            const go = walk(child);
            onPath.delete(key);
            if (!go) return false;
          }
          path.pop();
        }
      }
      return true;
    };

    return walk(start);
  };

  for (let length = 1; length <= maxLength; length++) {
    if (length >= options.distance(start) && !search(length)) break;
    levels.push({
      length,
      canonical: seen.size,
      irreducible: irreducible.length,
      direct,
    });
  }

  return { levels, capped, irreducible };
}
