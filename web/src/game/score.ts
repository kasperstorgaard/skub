import { getLevel, getMovesLeft, type Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";

/**
 * What a solution can score, one point per kind, three at most: solve, plus
 * perfect and first. A player's score on a puzzle is their best single
 * solution, for all time, not what their solves add up to. Flash is a solve
 * from the Flash start, and gives way to a full solve; it stays until Flash
 * goes. How it's shown is up to the UI. `getHighscoreRank` reads first as the rarer kind.
 */
export const SCORE_KINDS = ["solve", "perfect", "first", "flash"] as const;
export type ScoreKind = (typeof SCORE_KINDS)[number];

/** A player's points per kind, across all puzzles. */
export type UserScore = Record<ScoreKind, number>;

export type ScoreSolve = {
  /** The moves played at the level, after its start. */
  moves: number;
  /** This solve claimed the path: no one had found it before. Never Flash. */
  isNewPath: boolean;
  /** Stays until Flash goes. */
  flash: boolean;
};

export const emptyUserScore: UserScore = {
  solve: 0,
  perfect: 0,
  first: 0,
  flash: 0,
};

/** How far past a level's moves left a new path still earns first. */
export const FIRST_MAX_EXTRA_MOVES = 1;

/**
 * The kinds a solve scores at a level, earned or not. Perfect is solving in
 * the level's moves left, and first needs a new path within
 * {@link FIRST_MAX_EXTRA_MOVES} of it, or any detour would find one. Easy
 * below the puzzle's top level is one star, never perfect; first still goes by
 * the level's moves left. A Flash solve earns Flash in place of solve, until
 * Flash goes.
 */
export function getSolveScore(
  puzzle: Pick<Puzzle, "minMoves">,
  level: Level,
  solve: ScoreSolve,
): ScoreKind[] {
  if (solve.flash) return ["flash"];

  const left = getMovesLeft(puzzle.minMoves, level);
  const kinds: ScoreKind[] = ["solve"];
  const isEasyBelowTop =
    level === "easy" && getLevel(puzzle.minMoves) !== "easy";
  if (solve.moves <= left && !isEasyBelowTop) kinds.push("perfect");
  if (solve.isNewPath && solve.moves <= left + FIRST_MAX_EXTRA_MOVES)
    kinds.push("first");
  return kinds;
}

/**
 * One solve's own stars, as its URL tells them: the level and the moves played
 * after its start. A new path is the server's to say.
 */
export function getUrlStars(
  puzzle: Pick<Puzzle, "minMoves">,
  { moves, level }: { moves: Move[]; level: Level | null },
): ScoreKind[] {
  return getSolveScore(puzzle, level ?? "hard", {
    moves: moves.length,
    isNewPath: false,
    flash: false,
  });
}

/**
 * The stars the old app gave a solve, at the puzzle's own level. Written out,
 * first up to two moves over: past stars stay as earned.
 */
export function getImportedScore(
  puzzle: Pick<Puzzle, "minMoves">,
  solve: { moves: number; isFirst: boolean; flash: boolean },
): ScoreKind[] {
  if (solve.flash) return ["flash"];

  const kinds: ScoreKind[] = ["solve"];
  if (solve.moves <= puzzle.minMoves) kinds.push("perfect");
  if (solve.isFirst && solve.moves <= puzzle.minMoves + 2) kinds.push("first");
  return kinds;
}

/**
 * How a solution's kinds compare: more is better, Flash ranks below a solve,
 * and on as many stars first wins, as on the highscore.
 */
export function getScoreRank(kinds: ScoreKind[]): number {
  return (
    kinds.length -
    (kinds.includes("flash") ? 0.5 : 0) +
    (kinds.includes("first") ? 0.25 : 0)
  );
}

/**
 * Two solves of one puzzle at one level as a result: the better stars, compared
 * without pioneer, and the pioneer of either. Commutative.
 */
export function mergeScores(a: ScoreKind[], b: ScoreKind[]): ScoreKind[] {
  const stars = (kinds: ScoreKind[]) =>
    kinds.filter((kind) => kind !== "first");
  const best = getScoreRank(stars(b)) > getScoreRank(stars(a)) ? b : a;
  const isFirst = a.includes("first") || b.includes("first");
  return SCORE_KINDS.filter((kind) =>
    kind === "first" ? isFirst : best.includes(kind),
  );
}

/**
 * Points per star: 150 at most per puzzle. Stars alone would make a week's
 * best 21; 1,050 reads like the high score it is.
 */
export const SCORE_POINTS: UserScore = {
  solve: 50,
  perfect: 50,
  first: 50,
  flash: 50,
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
export function getHighscore(
  scores: Map<string, ScoreKind[]>[],
): HighscoreEntry[] {
  const byUser = new Map<string, UserScore>();
  for (const score of scores) {
    for (const [userId, kinds] of score) {
      const userScore = byUser.get(userId) ?? { ...emptyUserScore };
      for (const kind of kinds) userScore[kind]++;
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

/** A player's solution score per puzzle, by slug, each in display order. */
export type ScoreProgress = Record<string, ScoreKind[]>;

/** A player's points per kind, from their solution score on each puzzle. */
export function getProgressScore(score: ScoreProgress): UserScore {
  const userScore = { ...emptyUserScore };
  for (const kinds of Object.values(score)) {
    for (const kind of kinds) userScore[kind]++;
  }
  return userScore;
}

/** Kinds as bits, one per kind in {@link SCORE_KINDS} order, for the cookie. */
export function encodeScoreKinds(kinds: ScoreKind[]): number {
  return SCORE_KINDS.reduce(
    (bits, kind, i) => (kinds.includes(kind) ? bits | (1 << i) : bits),
    0,
  );
}

/** Kinds from {@link encodeScoreKinds} bits, in display order. */
export function decodeScoreKinds(bits: number): ScoreKind[] {
  return SCORE_KINDS.filter((_, i) => bits & (1 << i));
}
