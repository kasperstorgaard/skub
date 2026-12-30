// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * What happened on each move of a solution: who moved, how far, and what
 * stopped it. Movement itself is the game's (`getSlide`).
 */
import {
  COLS,
  getMoveSlide,
  getSlide,
  getSlides,
  isPositionSame,
  resolveMoves,
  ROWS,
  type Slide,
  type SlideBoard,
} from "../../src/game/board.ts";
import type {
  Direction,
  Move,
  Piece,
  Position,
  Wall,
} from "../../src/game/types.ts";

/** A piece is identified by its index in the starting board's `pieces`. */
export type Stop =
  | { type: "edge" | "wall" | "hole" | "loop" }
  | {
      type: Piece["type"];
      /** The pieces lined up behind the contact, nearest first. */
      pieceIds: number[];
      pieceTypes: Piece["type"][];
      stack: number;
    }
  /** Held on the entry portal because a piece sits on the exit. */
  | { type: "portal"; pieceId: number; pieceType: Piece["type"] };

export type StopEvent = {
  pieceId: number;
  pieceType: Piece["type"];
  from: Position;
  to: Position;
  direction: Direction;
  /** Cells travelled, summed over portal legs. */
  distance: number;
  portalled: boolean;
  onTarget: boolean;
  stop: Stop;
};

export type StudyBoard = SlideBoard & { destination?: Position };

export type LegalMove = {
  pieceId: number;
  direction: Direction;
  move: Move;
  slide: Slide;
};

const STEPS: Record<Direction, Position> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** Every move open in a state, looping portal slides included. */
export function legalMoves(board: SlideBoard): LegalMove[] {
  return board.pieces.flatMap((piece, pieceId) =>
    Object.entries(getSlides(piece, board)).map(([direction, slide]) => {
      const from = { x: piece.x, y: piece.y };
      const move: Move =
        slide.segments.length > 1
          ? [from, slide.target, slide.segments[0].at(-1)!]
          : [from, slide.target];

      return { pieceId, direction: direction as Direction, move, slide };
    }),
  );
}

// Asks the game whether a lone piece on `cell` is walled in that direction.
function isWalled(cell: Position, direction: Direction, walls: Wall[]) {
  const alone = {
    pieces: [{ ...cell, type: "blocker" as const }],
    walls,
    holes: [],
    portals: [],
  };
  return getSlide(cell, direction, alone)!.segments[0].length === 1;
}

/** What ends `slide`; `mover` indexes `board.pieces`, `ids` names them. */
export function findStop(
  board: SlideBoard,
  slide: Slide,
  direction: Direction,
  mover: number,
  ids: number[],
): Stop {
  if (slide.outcome === "dropped") return { type: "hole" };
  if (slide.outcome === "looped") return { type: "loop" };

  const pieceAt = (cell: Position) =>
    board.pieces.findIndex(
      (piece, i) => i !== mover && isPositionSame(piece, cell),
    );

  // Ending on a portal it slid into means the exit was occupied.
  const leg = slide.segments.at(-1)!;
  const entry = board.portals.find((p) => isPositionSame(p, slide.target));
  const exit = board.portals.find((p) => !isPositionSame(p, slide.target));
  if (entry && exit && leg.length > 1) {
    const holder = pieceAt(exit);
    const { type: pieceType } = board.pieces[holder];
    return { type: "portal", pieceId: ids[holder], pieceType };
  }

  const delta = STEPS[direction];
  const step = (p: Position) => ({ x: p.x + delta.x, y: p.y + delta.y });
  let cell = step(slide.target);

  if (cell.x < 0 || cell.x >= COLS || cell.y < 0 || cell.y >= ROWS) {
    return { type: "edge" };
  }
  if (isWalled(slide.target, direction, board.walls)) return { type: "wall" };

  const line: number[] = [];
  for (let index = pieceAt(cell); index >= 0; index = pieceAt(cell)) {
    line.push(index);
    if (isWalled(cell, direction, board.walls)) break;
    cell = step(cell);
  }

  const pieceTypes = line.map((i) => board.pieces[i].type);
  return {
    type: pieceTypes[0],
    pieceIds: line.map((i) => ids[i]),
    pieceTypes,
    stack: line.length,
  };
}

/** Replays a solution into one stop event per move. */
export function stopEvents(board: StudyBoard, moves: Move[]): StopEvent[] {
  let current = board;
  let ids = board.pieces.map((_, i) => i);

  return moves.map((move) => {
    const slide = getMoveSlide(move, current);
    if (!slide) throw new Error("Solution move is not playable");

    const mover = current.pieces.findIndex((p) => isPositionSame(p, move[0]));
    const [first, second] = slide.segments[0];
    const direction: Direction =
      second.x > first.x
        ? "right"
        : second.x < first.x
          ? "left"
          : second.y > first.y
            ? "down"
            : "up";

    const event: StopEvent = {
      pieceId: ids[mover],
      pieceType: current.pieces[mover].type,
      from: move[0],
      to: slide.target,
      direction,
      distance: slide.segments.reduce((sum, leg) => sum + leg.length - 1, 0),
      portalled: slide.segments.length > 1,
      onTarget:
        !!board.destination && isPositionSame(slide.target, board.destination),
      stop: findStop(current, slide, direction, mover, ids),
    };

    current = resolveMoves(current, [move]);
    if (slide.outcome === "dropped") ids = ids.filter((_, i) => i !== mover);

    return event;
  });
}
