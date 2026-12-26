import {
  getMoveSlide,
  isPositionSame,
  resolveMoves,
  type SlideBoard,
} from "@/game/board.ts";
import type { Move, Piece, Position } from "@/game/types.ts";
import type { KeyframeStop, PortalLoop, PortalWarp } from "@/lib/replay.ts";

export type TrackedPiece = Piece & { id: string };

/** A piece on its way into a hole. */
export type FallingPiece = {
  type: Piece["type"];
  from: Position;
  to: Position;
};

function getPieceId(piece: Piece, idx: number) {
  return `${piece.type === "puck" ? "p" : "b"}_${idx}`;
}

/**
 * The pieces after the moves, each keeping the id it started with. Array
 * position cannot be identity once a hole removes a piece: later slots shift up.
 */
export function trackPieces(board: SlideBoard, moves: Move[]): TrackedPiece[] {
  let pieces: TrackedPiece[] = board.pieces.map((piece, idx) => ({
    ...piece,
    id: getPieceId(piece, idx),
  }));

  for (const move of moves) {
    const slide = getMoveSlide(move, { ...board, pieces });
    if (!slide) break;

    pieces =
      slide.outcome === "dropped"
        ? pieces.filter((item) => !isPositionSame(item, move[0]))
        : pieces.map((piece) =>
            isPositionSame(piece, move[0]) ? { ...piece, ...move[1] } : piece,
          );
  }

  return pieces;
}

/** The piece the last move dropped in a hole, if it dropped one. */
export function getFallingPiece(
  board: SlideBoard,
  moves: Move[],
): FallingPiece | null {
  const lastMove = moves.at(-1);
  if (!lastMove) return null;

  const before = resolveMoves(board, moves.slice(0, -1));
  const slide = getMoveSlide(lastMove, before);
  if (slide?.outcome !== "dropped") return null;

  const piece = before.pieces.find((item) => isPositionSame(item, lastMove[0]));
  if (!piece) return null;

  // From the last leg, so a piece that fell after a portal drops from where it
  // came out rather than cutting across the board.
  const lastLeg = slide.segments[slide.segments.length - 1];

  return { type: piece.type, from: lastLeg[0], to: slide.target };
}

/** The circuit a piece is stuck on, if the last move ended in a portal loop. */
export function getPortalLoop(
  board: SlideBoard,
  moves: Move[],
): PortalLoop | null {
  const lastMove = moves.at(-1);
  if (!lastMove) return null;

  const pieces = trackPieces(board, moves.slice(0, -1));
  const slide = getMoveSlide(lastMove, { ...board, pieces });
  if (slide?.outcome !== "looped") return null;

  const piece = pieces.find((item) => isPositionSame(item, lastMove[0]));
  if (!piece) return null;

  // The last leg runs from the portal it came out of back into the one it
  // went in by: the circuit it now repeats.
  return { id: piece.id, leg: slide.segments[slide.segments.length - 1] };
}

/** The slide the last move took through a portal, if it took one. */
export function getPortalWarp(
  board: SlideBoard,
  moves: Move[],
): PortalWarp | null {
  const lastMove = moves.at(-1);
  if (!lastMove) return null;

  const pieces = trackPieces(board, moves.slice(0, -1));
  const slide = getMoveSlide(lastMove, { ...board, pieces });

  // One leg never reached a portal; a drop is the falling piece's job; a loop
  // has no end to travel to and circles on getPortalLoop's animation.
  if (!slide || slide.segments.length < 2) return null;
  if (slide.outcome !== "stopped") return null;

  const piece = pieces.find((item) => isPositionSame(item, lastMove[0]));
  if (!piece) return null;

  return { id: piece.id, legs: slide.segments, nonce: moves.length };
}

/**
 * What a replay animates: each move's slide for its piece, and the pieces a
 * hole swallows, which the solved board no longer has, at the cell they fall into.
 */
export function getReplay(board: SlideBoard, moves: Move[]) {
  const stops: KeyframeStop[] = [];
  const dropped: TrackedPiece[] = [];

  for (const [idx, move] of moves.entries()) {
    const pieces = trackPieces(board, moves.slice(0, idx));
    const piece = pieces.find((item) => isPositionSame(item, move[0]));
    const slide = getMoveSlide(move, { ...board, pieces });
    if (!piece || !slide) continue;

    const isDropped = slide.outcome === "dropped";
    stops.push({ id: piece.id, legs: slide.segments, dropped: isDropped });
    if (isDropped) dropped.push({ ...piece, ...slide.target });
  }

  return { stops, dropped };
}
