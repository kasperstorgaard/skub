import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";

import type { Direction, Piece, Position } from "@/game/types.ts";

export type SwipeMove = {
  direction: Direction;
  /** px/ms */
  velocity: number;
  /** px */
  cellSize: number;
};

export type GesturePoint = { x: number; y: number; time: number };

// A touch this close to a piece (in cells) picks it up.
const PROXIMITY_RADIUS = 1;

const MIN_SWIPE_VELOCITY = 0.5; // px/ms
const MAX_SWIPE_VELOCITY = 3; // px/ms
const MIN_PIECE_SPEED = 50; // ms

const SWIPE_MIN_MOVES = 3;
const SWIPE_ESCAPE_VELOCITY = 0.25; // px/ms
const SWIPE_MAX_REST_TIME = 100; // ms

/** Each direction owns a 90° quadrant; an exact diagonal goes to up or right. */
export function getSwipeDirection(dx: number, dy: number): Direction {
  const angle = (Math.atan2(-dy, dx) * (180 / Math.PI) + 360) % 360;
  if (angle >= 315 || angle < 45) return "right";
  if (angle < 135) return "up";
  if (angle < 225) return "left";
  return "down";
}

/** A swipe is a fast final stretch of a drag, lifted soon after. */
export function readSwipe(moves: GesturePoint[], end: GesturePoint) {
  if (moves.length < SWIPE_MIN_MOVES) return null;

  const current = moves[moves.length - 1];
  if (end.time - current.time > SWIPE_MAX_REST_TIME) return null;

  // Latest earlier move with a different timestamp.
  const previous = moves.findLast((move) => move.time !== current.time);
  if (!previous) return null;

  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  const velocity = Math.hypot(dx, dy) / (current.time - previous.time);
  if (velocity < SWIPE_ESCAPE_VELOCITY) return null;

  return { direction: getSwipeDirection(dx, dy), velocity };
}

/** The piece nearest a point (in cells) within the proximity radius. */
export function findNearestPiece<T extends Position>(
  point: { x: number; y: number },
  pieces: T[],
) {
  let closest: T | null = null;
  let closestDist = Infinity;

  for (const piece of pieces) {
    const dist = Math.hypot(
      point.x - (piece.x + 0.5),
      point.y - (piece.y + 0.5),
    );

    if (dist < closestDist && dist <= PROXIMITY_RADIUS) {
      closest = piece;
      closestDist = dist;
    }
  }

  return closest;
}

/** Slide duration (ms): a faster swipe, a faster slide. */
export function getMoveSpeed(
  src: Position,
  target: Position,
  { velocity, cellSize }: Pick<SwipeMove, "velocity" | "cellSize">,
) {
  const cells = Math.max(
    Math.abs(src.x - target.x),
    Math.abs(src.y - target.y),
  );
  const clamped = Math.min(
    Math.max(velocity, MIN_SWIPE_VELOCITY),
    MAX_SWIPE_VELOCITY,
  );

  return Math.max((cells * cellSize) / clamped, MIN_PIECE_SPEED);
}

type UseSwipeOptions = {
  pieces: Piece[];
  onSwipe: (piece: Position, move: SwipeMove) => void;
  isEnabled?: boolean;
};

const toPoint = (touch: Touch, time: number) => ({
  x: touch.clientX,
  y: touch.clientY,
  time,
});

/** Touch handlers that follow one finger from a piece to a swipe. */
function getSwipeHandlers(
  board: HTMLElement,
  getPieces: () => Piece[],
  onSwipe: (piece: Position, move: SwipeMove) => void,
) {
  let piece: Position | null = null;
  let cellSize = 0;
  let moves: GesturePoint[] = [];

  return {
    touchstart: (e: TouchEvent) => {
      piece = null;
      moves = [];
      // A second finger drops the gesture
      if (e.touches.length > 1) return;

      const rect = board.getBoundingClientRect();
      cellSize = rect.width / 8;
      const [touch] = e.touches;
      piece = findNearestPiece(
        {
          x: (touch.clientX - rect.left) / cellSize,
          y: (touch.clientY - rect.top) / cellSize,
        },
        getPieces(),
      );
    },
    touchmove: (e: TouchEvent) => {
      if (!piece) return;
      moves.push(toPoint(e.touches[0], e.timeStamp));
      if (e.cancelable) e.preventDefault();
    },
    touchend: (e: TouchEvent) => {
      if (!piece) return;

      const end = toPoint(e.changedTouches[0], e.timeStamp);
      const swipe = readSwipe(moves, end);
      if (swipe) {
        // No click on whatever the swipe ended over
        e.preventDefault();
        onSwipe(piece, { ...swipe, cellSize });
      }
      piece = null;
    },
    touchcancel: () => {
      piece = null;
    },
  };
}

/**
 * A swipe that starts on or near a piece moves it; elsewhere on the board the
 * page scrolls. Only such a touch has its scrolling cancelled.
 */
export function useSwipe(
  boardRef: RefObject<HTMLElement>,
  { pieces, onSwipe, isEnabled }: UseSwipeOptions,
) {
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;
  const onSwipeRef = useRef(onSwipe);
  onSwipeRef.current = onSwipe;

  useEffect(() => {
    const board = boardRef.current;
    if (!board || !isEnabled) return;

    const handlers = getSwipeHandlers(
      board,
      () => piecesRef.current,
      (piece, move) => onSwipeRef.current(piece, move),
    );

    // touchmove and touchend are non-passive: they cancel the scroll and click
    board.addEventListener("touchstart", handlers.touchstart, {
      passive: true,
    });
    board.addEventListener("touchmove", handlers.touchmove, { passive: false });
    board.addEventListener("touchend", handlers.touchend, { passive: false });
    board.addEventListener("touchcancel", handlers.touchcancel, {
      passive: true,
    });

    return () => {
      board.removeEventListener("touchstart", handlers.touchstart);
      board.removeEventListener("touchmove", handlers.touchmove);
      board.removeEventListener("touchend", handlers.touchend);
      board.removeEventListener("touchcancel", handlers.touchcancel);
    };
  }, [boardRef.current, isEnabled]);
}
