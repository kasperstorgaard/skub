import { isLooped, isMoveSame, resolveMoves } from "@/game/board.ts";
import type { SlideBoard } from "@/game/board.ts";
import { getLevelStart } from "@/game/level-start.ts";
import type { Level } from "@/game/levels.ts";
import type { SolverErrorReason } from "@/game/solver.ts";
import type { Move, Puzzle } from "@/game/types.ts";

/** `unsolved`: a search found nothing, or ran out of budget. */
export type NoHintReason = "no-puck" | "looped" | "unsolved";

export type Hint = { move: Move; remaining: number; offTrack: boolean };

/** Why nothing can be hinted from where the player stands, before solving. */
export function getNoHintReason(
  start: SlideBoard,
  played: Move[],
): NoHintReason | undefined {
  const board = resolveMoves(start, played);
  if (!board.pieces.some((piece) => piece.type === "puck")) return "no-puck";
  if (isLooped(start, played)) return "looped";
}

/**
 * The hint the puzzle's starts already hold, no search needed: they open one
 * optimal solution, so while play follows it, its next move is the hint.
 */
export function getStartHint(
  puzzle: Pick<Puzzle, "minMoves" | "mediumStart" | "easyStart">,
  play: { moves: Move[]; flash: boolean; level: Level | null },
): { move: Move; left: number } | undefined {
  if (play.flash) return undefined;
  // Easy's start is the longer one, and begins with medium's
  const opening = puzzle.easyStart ?? puzzle.mediumStart ?? [];
  const path = [...getLevelStart(puzzle, play.level), ...play.moves];
  const follows =
    path.length < opening.length &&
    path.every((move, index) => isMoveSame(move, opening[index]));
  if (!follows) return undefined;
  return { move: opening[path.length], left: puzzle.minMoves - path.length };
}

/** The solver's answer as a hint. */
export function toHint(
  solution: Move[] | undefined,
  /** Moves played up to the cursor. */
  played: number,
  minMoves: number,
): Hint | undefined {
  if (!solution?.length) return undefined;
  const remaining = solution.length;
  return {
    move: solution[0],
    remaining,
    offTrack: isOffTrack(played, remaining, minMoves),
  };
}

/** Off track once the moves played plus those left pass optimal + 2. */
export function isOffTrack(
  played: number,
  remaining: number,
  minMoves: number,
): boolean {
  return played + remaining > minMoves + 2;
}

/** Whether a solve that ended this way means there is no hint, not a fault. */
export function isNoHintError(reason: SolverErrorReason): boolean {
  return reason === "budget" || reason === "unsolvable";
}

export type HintView = "result" | "none" | "error" | "searching";

/**
 * What the hint dialog shows, first match wins: a hint already in the URL;
 * nothing to hint from here; a failed solve; otherwise the search.
 */
export function getHintView(state: {
  /** The URL carries a hinted move. */
  hasHint: boolean;
  noHint: NoHintReason | undefined;
  failed: boolean;
}): HintView {
  if (state.hasHint) return "result";
  if (state.noHint) return "none";
  if (state.failed) return "error";
  return "searching";
}
