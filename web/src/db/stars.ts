import { getScoreRank, type Score, type ScoreKind } from "@/game/score.ts";

/** A kind set as one 0/1 column per kind, so SQL never reads bits. */
export type StarFlags = Record<ScoreKind, 0 | 1>;

/** The score as 0/1 flags: perfect is any star past the first, the legacy columns' reading. */
export function toStarFlags(score: Score): StarFlags {
  return {
    solve: score.stars >= 1 ? 1 : 0,
    perfect: score.stars >= 2 ? 1 : 0,
    first: score.pioneer ? 1 : 0,
  };
}

/**
 * The score's rank as an INTEGER, `getScoreRank` x 4: its steps are quarters,
 * so it compares exactly, with no REAL in the column. Its stars and pioneer sets
 * are a strict order and the best is the highest.
 */
export function toStarRank(score: Score): number {
  return getScoreRank(score) * 4;
}
