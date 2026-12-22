import type { Signal } from "@preact/signals";

import {
  cycleCell,
  cycleWall,
  setCellContent,
  setDestination,
  toggleCorner,
  toggleWall,
} from "@/game/editor.ts";
import type {
  Board,
  CellContent,
  Position,
  Puzzle,
  Wall,
} from "@/game/types.ts";

/**
 * The editor's cell tools, each acting on the selected cell and doing nothing
 * without one. An edit clears `minMoves`: it was counted for the board before.
 */
export function useEditor(puzzle: Signal<Puzzle>, active?: Position) {
  const edit = (change: (board: Board, cell: Position) => Board) => {
    if (!active) return;

    puzzle.value = {
      ...puzzle.value,
      board: change(puzzle.value.board, active),
      minMoves: 0,
    };
  };

  return {
    toggleWall: (orientation: Wall["orientation"]) =>
      edit((board, cell) => toggleWall(board, cell, orientation)),
    toggleCorner: () => edit(toggleCorner),
    cycleWall: () => edit(cycleWall),
    cycleCell: () => edit(cycleCell),
    setCellContent: (content: CellContent) =>
      edit((board, cell) => setCellContent(board, cell, content)),
    setDestination: () => edit(setDestination),
  };
}
