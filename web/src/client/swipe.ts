import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";

import type { Direction, Piece, Position } from "@/game/types.ts";

export type SwipeMove = {
  direction: Direction;
  velocity: number;
  cellSize: number;
};

type UseSwipeOptions = {
  pieces: Piece[];
  onSwipe: (piece: Position, move: SwipeMove) => void;
  isEnabled?: boolean;
};

// Maximum distance (in grid cells) from touch point to match a piece.
const PROXIMITY_RADIUS = 1;

const MIN_SWIPE_VELOCITY = 0.5; // px/ms
const MAX_SWIPE_VELOCITY = 3; // px/ms
const MIN_PIECE_SPEED = 50; // ms

/**
 * Converts a unit-circle angle to a cardinal direction.
 *
 * 0°=right, 90°=up, 180°=left, 270°=down.
 * Quadrants: 315-45°→right, 45-135°→up, 135-225°→left, 225-315°→down.
 */
function angleToDirection(angleDeg: number): Direction {
  const a = ((angleDeg % 360) + 360) % 360;
  if (a >= 315 || a < 45) return "right";
  if (a >= 45 && a < 135) return "up";
  if (a >= 135 && a < 225) return "left";
  return "down";
}

// Gesture thresholds.
const SWIPE_MIN_MOVES = 3;
const SWIPE_ESCAPE_VELOCITY = 0.25; // px/ms
const SWIPE_MAX_REST_TIME = 100; // ms
const TAP_MAX_DELAY = 300; // ms
const TAP_MOVE_TOLERANCE = 10; // px per step, per axis

export type GesturePoint = { x: number; y: number; time: number };

type GestureTrace = {
  start: GesturePoint;
  moves: GesturePoint[];
  end: GesturePoint;
  region: { left: number; top: number; width: number; height: number };
};

/**
 * Reads a single-pointer trace as a swipe and/or a tap.
 * Swipe and tap are judged independently.
 */
export function readGesture({ start, moves, end, region }: GestureTrace) {
  const isInRegion = ({ x, y }: GesturePoint) =>
    x > region.left &&
    x < region.left + region.width &&
    y > region.top &&
    y < region.top + region.height;

  // Every point before the lift must stay inside the region.
  if (![start, ...moves].every(isInRegion)) {
    return { swipe: null, isTap: false };
  }

  return { swipe: readSwipe(moves, end), isTap: isTap(start, moves, end) };
}

function readSwipe(moves: GesturePoint[], end: GesturePoint) {
  if (moves.length < SWIPE_MIN_MOVES) return null;

  const current = moves[moves.length - 1];
  if (end.time - current.time > SWIPE_MAX_REST_TIME) return null;

  // Latest earlier move with a different timestamp.
  const previous = moves.findLast((move) => move.time !== current.time);
  if (!previous) return null;

  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  const distance = Math.round(Math.sqrt(dx * dx + dy * dy) * 100) / 100;
  const velocity = distance / (current.time - previous.time);
  if (velocity < SWIPE_ESCAPE_VELOCITY) return null;

  return { direction: angleToDirection(getAngle(dx, dy)), velocity };
}

function isTap(start: GesturePoint, moves: GesturePoint[], end: GesturePoint) {
  const delay = end.time - start.time;
  if (delay < 0 || delay > TAP_MAX_DELAY) return false;

  return moves.every((move, i) => {
    const prev = i === 0 ? start : moves[i - 1];
    return (
      Math.abs(move.x - prev.x) <= TAP_MOVE_TOLERANCE &&
      Math.abs(move.y - prev.y) <= TAP_MOVE_TOLERANCE
    );
  });
}

/** Screen delta to unit-circle degrees (0=right, 90=up). */
function getAngle(dx: number, dy: number): number {
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  return 360 - (angle < 0 ? 360 + angle : angle);
}

type FindNearestPieceOptions<T> = {
  touchX: number;
  touchY: number;
  boardRect: Pick<DOMRect, "left" | "top">;
  pieces: T[];
  cellSize: number;
};

/**
 * Given a touch point on the board, find the nearest piece within the proximity radius.
 * Returns the piece's position or null.
 */
export function findNearestPiece<T extends Position>({
  touchX,
  touchY,
  boardRect,
  pieces,
  cellSize,
}: FindNearestPieceOptions<T>): T | null {
  // Convert touch coordinates to grid position (0-7 fractional)
  const gridX = (touchX - boardRect.left) / cellSize;
  const gridY = (touchY - boardRect.top) / cellSize;

  let closest: T | null = null;
  let closestDist = Infinity;

  for (const piece of pieces) {
    // Piece center is at (piece.x + 0.5, piece.y + 0.5) in grid space
    const dx = gridX - (piece.x + 0.5);
    const dy = gridY - (piece.y + 0.5);
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < closestDist && dist <= PROXIMITY_RADIUS) {
      closest = piece;
      closestDist = dist;
    }
  }

  return closest;
}

/**
 * Calculates animation duration (ms) for a piece move based on swipe velocity.
 * Clamps velocity to [0.5, 3] px/ms range. Returns at least 50ms.
 */
export function calculateMoveSpeed(
  src: Position,
  target: Position,
  opts: { velocity: number; cellSize: number },
): number {
  const diffX = Math.abs(src.x - target.x);
  const diffY = Math.abs(src.y - target.y);
  const distance = Math.max(diffX, diffY) * opts.cellSize;

  const velocity = Math.min(
    Math.max(opts.velocity, MIN_SWIPE_VELOCITY),
    MAX_SWIPE_VELOCITY,
  );

  return Math.max(distance / velocity, MIN_PIECE_SPEED);
}

const toPoint = (e: PointerEvent) => ({
  x: e.clientX,
  y: e.clientY,
  time: Date.now(),
});

/** Passes a tap on the overlay to the element underneath. */
function forwardTap(regionEl: HTMLElement, e: PointerEvent) {
  // Hide the overlay to find the element underneath
  regionEl.style.pointerEvents = "none";
  const target = document.elementFromPoint(e.clientX, e.clientY);
  regionEl.style.pointerEvents = "";

  if (target instanceof HTMLElement) target.click();
}

/** The piece a touch landed on or near, with the board's cell size. */
function pickPiece(boardEl: HTMLElement, e: PointerEvent, pieces: Piece[]) {
  const boardRect = boardEl.getBoundingClientRect();
  const cellSize = boardRect.width / 8;
  const touchX = e.clientX;
  const touchY = e.clientY;

  return {
    cellSize,
    piece: findNearestPiece({ touchX, touchY, boardRect, pieces, cellSize }),
  };
}

type SwipeTracking = {
  regionEl: HTMLElement;
  boardEl: HTMLElement;
  getPieces: () => Piece[];
  onSwipe: UseSwipeOptions["onSwipe"];
};

type Gesture = {
  start: GesturePoint | null;
  moves: GesturePoint[];
  // Piece found at the last pointerdown, cleared once a gesture uses it
  touchedPiece: Position | null;
  cellSize: number | null;
};

function resetGesture(g: Gesture) {
  g.start = null;
  g.moves = [];
}

/** Reads the finished trace: a swipe moves the touched piece, a tap is passed on. */
function finishGesture(
  g: Gesture,
  { regionEl, onSwipe }: Pick<SwipeTracking, "regionEl" | "onSwipe">,
  e: PointerEvent,
) {
  if (!g.start) return;

  const { swipe, isTap: tapped } = readGesture({
    start: g.start,
    moves: g.moves,
    end: toPoint(e),
    region: regionEl.getBoundingClientRect(),
  });
  resetGesture(g);

  if (swipe && g.touchedPiece && g.cellSize) {
    onSwipe(g.touchedPiece, { ...swipe, cellSize: g.cellSize });
    g.touchedPiece = null;
  }

  if (tapped) {
    forwardTap(regionEl, e);
    g.touchedPiece = null;
  }
}

/** Pointer handlers that follow one finger from a piece to a swipe or tap. */
function getSwipeHandlers(tracking: SwipeTracking) {
  const g: Gesture = {
    start: null,
    moves: [],
    touchedPiece: null,
    cellSize: null,
  };
  const pointerIds = new Set<number>();

  return {
    pointerdown: (e: PointerEvent) => {
      // A pointer whose up we never saw (mouse released outside)
      if (pointerIds.has(e.pointerId)) pointerIds.clear();
      pointerIds.add(e.pointerId);
      // A second pointer drops the gesture
      if (pointerIds.size > 1) return resetGesture(g);

      g.start = toPoint(e);
      g.moves = [];
      g.touchedPiece = null;

      // Only a touch picks up a piece
      if (e.pointerType === "mouse") return;

      const { piece, cellSize } = pickPiece(
        tracking.boardEl,
        e,
        tracking.getPieces(),
      );
      g.touchedPiece = piece;
      g.cellSize = cellSize;
    },
    pointermove: (e: PointerEvent) => {
      if (!g.start || !pointerIds.has(e.pointerId)) return;
      g.moves.push(toPoint(e));
    },
    pointerup: (e: PointerEvent) => {
      pointerIds.delete(e.pointerId);
      finishGesture(g, tracking, e);
    },
    pointercancel: (e: PointerEvent) => {
      pointerIds.delete(e.pointerId);
      resetGesture(g);
    },
  };
}

/**
 * Board-level swipe detection with pointer events on the swipe region.
 * On pointerdown, finds the nearest piece via proximity detection.
 * On pointerup, reads the trace with readGesture: a swipe calls onSwipe,
 * a tap is forwarded to the element underneath.
 *
 * Mobile only — skips initialization on non-touch devices.
 */
export function useSwipe(
  regionRef: RefObject<HTMLElement>,
  boardRef: RefObject<HTMLElement>,
  { pieces, onSwipe, isEnabled }: UseSwipeOptions,
): void {
  // Use refs for values that change frequently to avoid re-binding listeners
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;

  const onSwipeRef = useRef(onSwipe);
  onSwipeRef.current = onSwipe;

  useEffect(() => {
    const regionEl = regionRef.current;
    const boardEl = boardRef.current;
    if (!regionEl || !boardEl || !isEnabled) return;
    if (!("ontouchstart" in window)) return;

    const handlers = getSwipeHandlers({
      regionEl,
      boardEl,
      getPieces: () => piecesRef.current,
      onSwipe: (piece, move) => onSwipeRef.current(piece, move),
    });

    regionEl.addEventListener("pointerdown", handlers.pointerdown);
    regionEl.addEventListener("pointermove", handlers.pointermove);
    regionEl.addEventListener("pointerup", handlers.pointerup);
    regionEl.addEventListener("pointercancel", handlers.pointercancel);

    return () => {
      regionEl.removeEventListener("pointerdown", handlers.pointerdown);
      regionEl.removeEventListener("pointermove", handlers.pointermove);
      regionEl.removeEventListener("pointerup", handlers.pointerup);
      regionEl.removeEventListener("pointercancel", handlers.pointercancel);
    };
  }, [regionRef.current, boardRef.current, isEnabled]);
}
