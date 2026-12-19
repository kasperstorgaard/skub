import { isLooped, resolveMoves } from "@/game/board.ts";
import type { SlideBoard } from "@/game/board.ts";
import type { Move } from "@/game/types.ts";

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

export type HintView = "result" | "ask" | "none" | "error" | "searching";

/**
 * What the hint dialog shows, first match wins: a hint already in the URL;
 * nothing to hint from here; a hint not asked for, the ask; a failed solve;
 * otherwise the search.
 */
export function getHintView(state: {
  /** The URL carries a hinted move. */
  hasHint: boolean;
  /** The hint cookie is set: the hint was asked for. */
  used: boolean;
  noHint: NoHintReason | undefined;
  failed: boolean;
}): HintView {
  if (state.hasHint) return "result";
  if (state.noHint) return "none";
  if (!state.used) return "ask";
  if (state.failed) return "error";
  return "searching";
}
