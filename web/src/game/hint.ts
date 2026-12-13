import { isLooped, resolveMoves } from "@/game/board.ts";
import type { SlideBoard } from "@/game/board.ts";
import type { Move } from "@/game/types.ts";

export type NoHintReason = "no-puck" | "looped";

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

/** The solver's answer as a hint; off track once the total passes optimal + 2. */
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
    offTrack: played + remaining > minMoves + 2,
  };
}
