// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Feature 1: filler moves.
 * v1: short, or at most one non-reversing direction; counted at both ends.
 * v2: stopped by the edge or a wall (no piece involved); counted anywhere.
 */
import { getSlides, resolveMoves } from "../../src/game/board.ts";
import type { Direction, Move } from "../../src/game/types.ts";
import { type StopEvent, stopEvents, type StudyBoard } from "./stop-events.ts";

const SHORT_DISTANCE = 2;

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export type FillerReason = "short" | "forced" | "edge" | "wall";

export type ScoredMove = StopEvent & { filler: FillerReason[] };

/** Stop events, each tagged with why it counts as filler (empty if not). */
export function fillerMoves(board: StudyBoard, moves: Move[]): ScoredMove[] {
  const previous = new Map<number, Direction>();
  let current = board;

  return stopEvents(board, moves).map((event, i) => {
    const last = previous.get(event.pieceId);
    const options = Object.keys(getSlides(event.from, current)).filter(
      (direction) => !last || direction !== OPPOSITE[last],
    );

    const filler: FillerReason[] = [];
    if (event.distance <= SHORT_DISTANCE) filler.push("short");
    if (options.length <= 1) filler.push("forced");

    previous.set(event.pieceId, event.direction);
    current = resolveMoves(current, [moves[i]]);

    return Object.assign(event, { filler });
  });
}

/** Lengths of the filler runs at both ends; no move counts twice. */
export function fillerRuns(moves: Pick<ScoredMove, "filler">[]) {
  const firstReal = moves.findIndex((move) => move.filler.length === 0);
  if (firstReal === -1) return { head: moves.length, tail: 0 };

  const lastReal = moves.findLastIndex((move) => move.filler.length === 0);
  return { head: firstReal, tail: moves.length - 1 - lastReal };
}

/**
 * The filler no optimal solution avoids: the solution with the least, ties by
 * the shortest head.
 */
export function boardFiller(board: StudyBoard, solutions: Move[][]) {
  const scored = solutions.map((solution) => {
    const moves = fillerMoves(board, solution);
    const { head, tail } = fillerRuns(moves);
    return { head, tail, filler: head + tail, moves };
  });

  return scored.reduce((best, next) =>
    next.filler < best.filler ||
    (next.filler === best.filler && next.head < best.head)
      ? next
      : best,
  );
}

/** v2: stop events, a move being filler when only the board stopped it. */
export function stopFillerMoves(
  board: StudyBoard,
  moves: Move[],
): ScoredMove[] {
  return stopEvents(board, moves).map((event) => {
    const { type } = event.stop;
    const filler: FillerReason[] =
      type === "edge" || type === "wall" ? [type] : [];

    return Object.assign(event, { filler });
  });
}

/**
 * v2: the fewest filler moves any optimal solution gets by with, ties by the
 * shortest head. `head`, `tail` and `middle` split that solution's count.
 */
export function boardStopFiller(board: StudyBoard, solutions: Move[][]) {
  const scored = solutions.map((solution) => {
    const moves = stopFillerMoves(board, solution);
    const filler = moves.filter((move) => move.filler.length > 0).length;
    const { head, tail } = fillerRuns(moves);
    return { head, tail, middle: filler - head - tail, filler, moves };
  });

  return scored.reduce((best, next) =>
    next.filler < best.filler ||
    (next.filler === best.filler && next.head < best.head)
      ? next
      : best,
  );
}
