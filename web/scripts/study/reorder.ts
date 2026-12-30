// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Brute force: in which other orders can exactly these moves be played? */
import {
  getMoveSlide,
  isPositionSame,
  resolveMoves,
} from "../../src/game/board.ts";
import type { Move } from "../../src/game/types.ts";
import { type StopEvent, stopEvents, type StudyBoard } from "./stop-events.ts";

export type Pair = [number, number];

// The nearest piece a move came to rest against; lined-up pieces behind don't count.
const stopper = ({ stop }: StopEvent) =>
  "pieceIds" in stop
    ? stop.pieceIds[0]
    : "pieceId" in stop
      ? stop.pieceId
      : null;

/** Orders of the original move indexes in which every move stays the same move. */
export function validOrders(board: StudyBoard, moves: Move[], cap: number) {
  const original = stopEvents(board, moves);
  const orders: number[][] = [];
  const order: number[] = [];
  const used = moves.map(() => false);
  let capped = false;

  // `ids` maps each piece still on the board to its starting index.
  const search = (state: StudyBoard, ids: number[]) => {
    if (capped) return;
    if (order.length === moves.length) {
      if (orders.length === cap) capped = true;
      else orders.push([...order]);
      return;
    }

    for (const [index, move] of moves.entries()) {
      if (used[index]) continue;

      const expected = original[index];
      const mover = state.pieces.findIndex((p) => isPositionSame(p, move[0]));
      if (ids[mover] !== expected.pieceId) continue;
      if (!getMoveSlide(move, state)) continue;

      // Replayed alone, so its piece ids are indexes into this state.
      const [event] = stopEvents(state, [move]);
      if (!isPositionSame(event.to, expected.to)) continue;
      if (event.stop.type !== expected.stop.type) continue;
      const blocker = stopper(event);
      if ((blocker === null ? null : ids[blocker]) !== stopper(expected)) {
        continue;
      }

      used[index] = true;
      order.push(index);
      search(
        resolveMoves(state, [move]),
        event.stop.type === "hole" ? ids.filter((_, i) => i !== mover) : ids,
      );
      order.pop();
      used[index] = false;
    }
  };

  search(
    board,
    board.pieces.map((_, i) => i),
  );

  return { orders, capped };
}

/** Pairs `[i, j]` where move `i` precedes move `j` in every order. */
export function alwaysBefore(orders: number[][], size: number): Pair[] {
  const positions = orders.map((order) => {
    const at: number[] = [];
    order.forEach((move, position) => (at[move] = position));
    return at;
  });
  const moves = Array.from({ length: size }, (_, i) => i);

  return moves.flatMap((i) =>
    moves
      .filter((j) => i !== j && positions.every((at) => at[i] < at[j]))
      .map((j): Pair => [i, j]),
  );
}

/** How many orderings of `size` moves respect every pair, counted up to `cap`. */
export function linearExtensions(
  pairs: Pair[],
  size: number,
  cap: number,
): number {
  const placed = Array.from({ length: size }, () => false);
  let count = 0;

  const search = (depth: number) => {
    if (count === cap) return;
    if (depth === size) {
      count++;
      return;
    }

    for (let move = 0; move < size; move++) {
      if (placed[move]) continue;
      if (pairs.some(([i, j]) => j === move && !placed[i])) continue;

      placed[move] = true;
      search(depth + 1);
      placed[move] = false;
    }
  };
  search(0);

  return count;
}
