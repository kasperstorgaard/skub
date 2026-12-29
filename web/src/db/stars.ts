import { getScoreRank, SCORE_KINDS, type ScoreKind } from "@/game/score.ts";

/** A kind set as one 0/1 column per kind, so SQL never reads bits. */
export type StarFlags = Record<ScoreKind, 0 | 1>;

/** A stored row's star columns; `flash` is read as a solve. */
export type StarColumns = Record<ScoreKind, number> & { flash: number };

/** The kinds as 0/1 flags. */
export function toStarFlags(kinds: ScoreKind[]): StarFlags {
  return {
    solve: kinds.includes("solve") ? 1 : 0,
    perfect: kinds.includes("perfect") ? 1 : 0,
    first: kinds.includes("first") ? 1 : 0,
  };
}

/** The flags as kinds, in display order. */
export function fromStarFlags(flags: StarColumns): ScoreKind[] {
  return SCORE_KINDS.filter(
    (kind) => flags[kind] === 1 || (kind === "solve" && flags.flash === 1),
  );
}

/**
 * The kinds' rank as an INTEGER, `getScoreRank` x 4: its steps are quarters,
 * so it compares exactly, with no REAL in the column. Only four kind sets
 * occur, so it is a strict order and the best is the highest.
 */
export function toStarRank(kinds: ScoreKind[]): number {
  return getScoreRank(kinds) * 4;
}
