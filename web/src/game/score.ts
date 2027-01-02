import { getLevel, getMovesLeft, LEVELS, type Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";

/**
 * What a solution can score, one point per kind, three at most: solve, plus
 * perfect and first. A player's score on a puzzle is their best single
 * solution, for all time, not what their solves add up to. How it's shown is
 * up to the UI. `getHighscoreRank` reads first as the rarer kind.
 */
export const SCORE_KINDS = ["solve", "perfect", "first"] as const;
export type ScoreKind = (typeof SCORE_KINDS)[number];

/** A solve's score: its number of stars, and whether it is a first-found path. */
export type Score = { stars: number; pioneer: boolean };

export const emptyScore: Score = { stars: 0, pioneer: false };

/** A player's points per kind, across all puzzles. */
export type UserScore = Record<ScoreKind, number>;

export type ScoreSolve = {
  /** The moves played at the level, after its start. */
  moves: number;
  /** This solve claimed the path: no one had found it before. */
  isNewPath: boolean;
};

export const emptyUserScore: UserScore = {
  solve: 0,
  perfect: 0,
  first: 0,
};

/** How far past a level's moves left a new path still earns first. */
export const FIRST_MAX_EXTRA_MOVES = 1;

/** How far past a top level's moves left still earns its second star. */
export const TOP_MAX_EXTRA_MOVES = 2;

/**
 * The stars a solve scores at a level, and first. At the puzzle's top level
 * (or above it) perfect is three stars and within {@link TOP_MAX_EXTRA_MOVES}
 * of it two; one level below the top, perfect is two; two below, one. First
 * needs a new path within {@link FIRST_MAX_EXTRA_MOVES} of it, or any detour
 * would find one, by the level's moves left.
 */
export function getSolveScore(
  puzzle: Pick<Puzzle, "minMoves">,
  level: Level,
  solve: ScoreSolve,
): Score {
  const left = getMovesLeft(puzzle.minMoves, level);
  const top = getLevel(puzzle.minMoves);
  const below = LEVELS.indexOf(top) - LEVELS.indexOf(level);
  let stars = 1;
  if (below <= 0) {
    if (solve.moves <= left) stars = 3;
    else if (solve.moves <= left + TOP_MAX_EXTRA_MOVES) stars = 2;
  } else if (below === 1 && solve.moves <= left) {
    stars = 2;
  }
  const pioneer =
    solve.isNewPath && solve.moves <= left + FIRST_MAX_EXTRA_MOVES;
  return { stars, pioneer };
}

/** The most stars a solve at a level can score on this puzzle. */
export function getStarCeiling(
  puzzle: Pick<Puzzle, "minMoves">,
  level: Level,
): number {
  const perfect = { moves: 0, isNewPath: false };
  return getSolveScore(puzzle, level, perfect).stars;
}

/**
 * One solve's own stars, as its URL tells them: the level and the moves played
 * after its start. A new path is the server's to say.
 */
export function getUrlStars(
  puzzle: Pick<Puzzle, "minMoves">,
  { moves, level }: { moves: Move[]; level: Level | null },
): Score {
  return getSolveScore(puzzle, level ?? "hard", {
    moves: moves.length,
    isNewPath: false,
  });
}

/**
 * The stars the old app gave a solve, at the puzzle's own level. Written out,
 * first up to two moves over: past stars stay as earned.
 */
export function getImportedScore(
  puzzle: Pick<Puzzle, "minMoves">,
  solve: { moves: number; isFirst: boolean },
): Score {
  const stars = solve.moves <= puzzle.minMoves ? 2 : 1;
  const pioneer = solve.isFirst && solve.moves <= puzzle.minMoves + 2;
  return { stars, pioneer };
}

/** Whether a score holds anything: a star or a pioneer. */
export function isScored(score: Score | undefined): boolean {
  return score !== undefined && (score.stars > 0 || score.pioneer);
}

/**
 * How a solution's scores compare: more is better, and on as many stars first
 * wins, as on the highscore. A pioneer counts as a star and a quarter.
 */
export function getScoreRank(score: Score): number {
  return score.stars + (score.pioneer ? 1.25 : 0);
}

/** The solve that counts of two: the higher {@link getScoreRank}. */
export function getBetterScore(a: Score, b: Score): Score {
  return getScoreRank(b) > getScoreRank(a) ? b : a;
}

/**
 * Two solves of one puzzle at one level as a result: the better stars, compared
 * without pioneer, and the pioneer of either. Commutative.
 */
export function mergeScores(a: Score, b: Score): Score {
  const best = b.stars > a.stars ? b : a;
  return { stars: best.stars, pioneer: a.pioneer || b.pioneer };
}

/**
 * Points per star or pioneer: 100, 150 and 200 at most per puzzle at easy,
 * medium and hard. Stars alone would make a week's
 * best 21; 1,050 reads like the high score it is.
 */
export const SCORE_POINTS: UserScore = {
  solve: 50,
  perfect: 50,
  first: 50,
};

/** A player's points, across all puzzles. */
export function getTotalScore(userScore: UserScore): number {
  return SCORE_KINDS.reduce(
    (points, kind) => points + userScore[kind] * SCORE_POINTS[kind],
    0,
  );
}

/**
 * Sorts the highscore by points, ties broken by pioneers. A point is 50 for a
 * star or a pioneer, so equal points and pioneers are equal stars. Reads
 * higher first.
 */
export function getHighscoreRank(userScore: UserScore): [number, number] {
  return [getTotalScore(userScore), userScore.first];
}

/** A player and their points per kind, on a highscore. */
export type HighscoreEntry = { userId: string; userScore: UserScore };

/**
 * Players ranked by their solution scores on some puzzles, one map of player
 * to kinds per puzzle. Ties past the rank go by user id, highest first, as the
 * stored highscore reads.
 */
export function getHighscore(scores: Map<string, Score>[]): HighscoreEntry[] {
  const byUser = new Map<string, UserScore>();
  for (const score of scores) {
    for (const [userId, solveScore] of score) {
      const userScore = byUser.get(userId) ?? { ...emptyUserScore };
      addScore(userScore, solveScore);
      byUser.set(userId, userScore);
    }
  }

  return [...byUser]
    .map(([userId, userScore]) => ({ userId, userScore }))
    .sort((a, b) => {
      const rankA = getHighscoreRank(a.userScore);
      const rankB = getHighscoreRank(b.userScore);
      return (
        rankB[0] - rankA[0] ||
        rankB[1] - rankA[1] ||
        (a.userId < b.userId ? 1 : -1)
      );
    });
}

/** A player's solution score per puzzle, by slug. */
export type ScoreProgress = Record<string, Score>;

/** A player's points per kind, from their solution score on each puzzle. */
export function getProgressScore(score: ScoreProgress): UserScore {
  const userScore = { ...emptyUserScore };
  for (const solveScore of Object.values(score))
    addScore(userScore, solveScore);
  return userScore;
}

function addScore(userScore: UserScore, score: Score) {
  if (score.stars >= 1) userScore.solve++;
  userScore.perfect += Math.max(score.stars - 1, 0);
  if (score.pioneer) userScore.first++;
}

/** The cookie bit of a third star; bits 1, 2 and 4 are solve, perfect and first. */
const THIRD_STAR_BIT = 16;

/** A score as bits, one per kind in {@link SCORE_KINDS} order, for the cookie. */
export function encodeScore(score: Score): number {
  const bits = SCORE_KINDS.reduce((bits, kind, i) => {
    const has =
      kind === "first"
        ? score.pioneer
        : score.stars >= (kind === "solve" ? 1 : 2);
    return has ? bits | (1 << i) : bits;
  }, 0);
  return score.stars >= 3 ? bits | THIRD_STAR_BIT : bits;
}

/** A score from {@link encodeScore} bits; bit 8, an old cookie's Flash solve, is ignored. */
export function decodeScore(bits: number): Score {
  return {
    stars: (bits & 1 ? 1 : 0) + (bits & 2 ? 1 : 0) + (bits & 16 ? 1 : 0),
    pioneer: !!(bits & 4),
  };
}
