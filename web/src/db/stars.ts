import { getScoreRank, type Score, type ScoreKind } from "@/game/score.ts";

/** A kind set as one 0/1 column per kind, so SQL never reads bits. */
export type StarFlags = Record<ScoreKind, 0 | 1>;

/** A stored row's star columns; `flash` is read as a solve. */
export type StarColumns = Record<ScoreKind, number> & { flash: number };

/** The score as 0/1 flags. */
export function toStarFlags(score: Score): StarFlags {
  return {
    solve: score.stars.includes("solve") ? 1 : 0,
    perfect: score.stars.includes("perfect") ? 1 : 0,
    first: score.pioneer ? 1 : 0,
  };
}

/** The flags as a score. */
export function fromStarFlags(flags: StarColumns): Score {
  const stars: Score["stars"] = [];
  if (flags.solve === 1 || flags.flash === 1) stars.push("solve");
  if (flags.perfect === 1) stars.push("perfect");
  return { stars, pioneer: flags.first === 1 };
}

/**
 * The score's rank as an INTEGER, `getScoreRank` x 4: its steps are quarters,
 * so it compares exactly, with no REAL in the column. Only four kind sets
 * occur, so it is a strict order and the best is the highest.
 */
export function toStarRank(score: Score): number {
  return getScoreRank(score) * 4;
}

/** A row's star count beside its pioneer flag. */
export type StarCount = { stars: number; pioneer: number };

/** The score as a stored count. */
export function toStarCount(score: Score): StarCount {
  return { stars: score.stars.length, pioneer: score.pioneer ? 1 : 0 };
}

/** A stored count as a score: one star is a solve, two add perfect. */
export function fromStarCount(row: StarCount): Score {
  const kinds: Score["stars"] = ["solve", "perfect"];
  return { stars: kinds.slice(0, row.stars), pioneer: row.pioneer === 1 };
}
