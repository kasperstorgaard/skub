// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Output helpers the feature reports share. */
import { createHash } from "node:crypto";

import { formatPuzzle } from "../../src/game/formatter.ts";
import { encodePosition } from "../../src/game/strings.ts";
import type { Direction, Piece, Position } from "../../src/game/types.ts";
import type { PoolBoard } from "./pool.ts";

const ARROWS = { up: "↑", right: "→", down: "↓", left: "←" };

/** `#C3↑C1` */
export const notation = (
  type: Piece["type"],
  from: Position,
  direction: Direction,
  to: Position,
) =>
  `${type === "puck" ? "@" : "#"}${encodePosition(from)}${ARROWS[direction]}${encodePosition(to)}`;

export const grid = (board: PoolBoard) =>
  formatPuzzle(board.puzzle).split("```")[1].trim();

// Arbitrary but stable order within a tie, so names don't decide the extremes.
export const shuffle = (ref: string) =>
  createHash("sha1").update(ref).digest("hex");

export const line = (cells: (string | number)[]) =>
  console.log(cells.map((cell) => String(cell).padStart(9)).join(""));
