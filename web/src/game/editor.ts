import { getCellContent, isPositionSame } from "@/game/board.ts";
import {
  CELL_CONTENTS,
  type Board,
  type CellContent,
  type Position,
  type Wall,
} from "@/game/types.ts";

type Orientation = Wall["orientation"];

function getOrientations(board: Pick<Board, "walls">, cell: Position) {
  return board.walls
    .filter((wall) => isPositionSame(wall, cell))
    .map((wall) => wall.orientation);
}

function setWalls<TBoard extends Pick<Board, "walls">>(
  board: TBoard,
  cell: Position,
  orientations: Orientation[],
): TBoard {
  const others = board.walls.filter((wall) => !isPositionSame(wall, cell));

  return {
    ...board,
    walls: [
      ...others,
      ...orientations.map((orientation) => ({ ...cell, orientation })),
    ],
  };
}

/** Each side of the cell toggles alone: the other one stays as it was. */
export function toggleWall<TBoard extends Pick<Board, "walls">>(
  board: TBoard,
  cell: Position,
  orientation: Orientation,
): TBoard {
  const current = getOrientations(board, cell);

  return setWalls(
    board,
    cell,
    current.includes(orientation)
      ? current.filter((other) => other !== orientation)
      : [...current, orientation],
  );
}

/** Both sides at once, or none when both are already there. */
export function toggleCorner<TBoard extends Pick<Board, "walls">>(
  board: TBoard,
  cell: Position,
): TBoard {
  return setWalls(
    board,
    cell,
    getOrientations(board, cell).length === 2 ? [] : ["horizontal", "vertical"],
  );
}

/** None, then horizontal, then vertical, then none again. */
export function cycleWall<TBoard extends Pick<Board, "walls">>(
  board: TBoard,
  cell: Position,
): TBoard {
  const current = getOrientations(board, cell);

  if (current.length === 0) return setWalls(board, cell, ["horizontal"]);
  if (current.length === 1 && current[0] === "horizontal") {
    return setWalls(board, cell, ["vertical"]);
  }
  return setWalls(board, cell, []);
}

/** Puts the content in the cell; what is already there clears it instead. */
export function setCellContent(
  board: Board,
  cell: Position,
  content: CellContent | null,
): Board {
  const target = content === getCellContent(board, cell) ? null : content;

  // A cell holds one thing, so start by emptying it.
  let pieces = board.pieces.filter((piece) => !isPositionSame(piece, cell));
  const holes = board.holes.filter((hole) => !isPositionSame(hole, cell));
  let portals = board.portals.filter((portal) => !isPositionSame(portal, cell));

  // The puck is unique: any other one goes.
  if (target === "puck") {
    pieces = pieces.filter((piece) => piece.type !== "puck");
  }

  if (target === "puck" || target === "blocker") {
    pieces = [...pieces, { ...cell, type: target }];
  } else if (target === "hole") {
    holes.push({ ...cell });
  } else if (target === "portal") {
    // Portals work in pairs, so a third one retires the oldest.
    portals = [...portals, { ...cell }].slice(-2);
  }

  // A hazard takes the whole cell, destination included: the board is invalid
  // until one is placed again, as it is with no puck.
  const takesCell = target === "hole" || target === "portal";
  const destination =
    takesCell && board.destination && isPositionSame(board.destination, cell)
      ? undefined
      : board.destination;

  return { ...board, pieces, holes, portals, destination };
}

/** Blocker, puck, hole, portal, then empty again. */
export function cycleCell(board: Board, cell: Position): Board {
  const current = getCellContent(board, cell);
  const index = current ? CELL_CONTENTS.indexOf(current) : -1;

  return setCellContent(board, cell, CELL_CONTENTS[index + 1] ?? null);
}

/** Nothing can sit under the destination: a hole or portal there goes. */
export function setDestination(board: Board, cell: Position): Board {
  return {
    ...board,
    destination: cell,
    holes: board.holes.filter((hole) => !isPositionSame(hole, cell)),
    portals: board.portals.filter((portal) => !isPositionSame(portal, cell)),
  };
}
