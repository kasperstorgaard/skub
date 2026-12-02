import { migrate, type Exec, type Migration } from "#/db/sql.ts";
import { fromStarFlags, toStarFlags, toStarRank } from "#/db/stars.ts";
import { getSolveScore, type ScoreKind } from "#/game/score.ts";
import { encodeMoves, getCanonicalMoveKey } from "#/game/strings.ts";
import type { Move, Puzzle } from "#/game/types.ts";

/** The PuzzleDO's schema; `deleteAll()` drops it, and it runs again. */
const puzzleMigrations: readonly Migration[] = [
  [
    `CREATE TABLE solution (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      moves TEXT NOT NULL,
      move_count INTEGER NOT NULL,
      path TEXT NOT NULL,
      solve INTEGER NOT NULL,
      perfect INTEGER NOT NULL,
      first INTEGER NOT NULL,
      flash INTEGER NOT NULL,
      rank INTEGER NOT NULL,
      claimed INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    // A player finds a path once, Flash apart from full.
    "CREATE UNIQUE INDEX solution_by_player_path ON solution (player_id, path, flash)",
    // One claim per path; Flash never claims.
    "CREATE UNIQUE INDEX solution_claimed_path ON solution (path) WHERE claimed = 1",
    "CREATE INDEX solution_pending ON solution (pending) WHERE pending = 1",
    // A player's latest rating of the puzzle.
    `CREATE TABLE rating (
      player_id TEXT PRIMARY KEY,
      id TEXT NOT NULL,
      difficulty TEXT,
      liked INTEGER,
      source TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    "CREATE INDEX rating_pending ON rating (pending) WHERE pending = 1",
    `CREATE TABLE feedback (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      message TEXT NOT NULL,
      reply_to TEXT,
      source TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    "CREATE INDEX feedback_pending ON feedback (pending) WHERE pending = 1",
  ],
];

/** Bring a PuzzleDO's tables up to date. */
export function migratePuzzle(exec: Exec): void {
  migrate(exec, puzzleMigrations);
}

export type SolveInput = {
  /** Made by the client, so a redelivered solve is the same solve. */
  id: string;
  playerId: string;
  name: string;
  /** The whole solve: a Flash start's moves included. */
  moves: Move[];
  flash: boolean;
  /** Epoch ms. */
  at: number;
  puzzle: Pick<Puzzle, "minMoves">;
};

export type SolveResult = {
  id: string;
  /** False when the solve was already stored: nothing changed. */
  isNew: boolean;
  /** This solve claimed its path. */
  isNewPath: boolean;
  /** This solve's stars, for the celebration. */
  stars: ScoreKind[];
  /** The player's best stars on the puzzle, for the score cookie. */
  score: ScoreKind[];
};

type StoredSolution = { id: string; claimed: number } & Record<
  ScoreKind,
  number
>;

/**
 * Stores a solve, claims its path, and flags it for the outbox. Pure on
 * `exec`: the caller wraps it in `transactionSync` and arms the alarm.
 */
export function solve(exec: Exec, input: SolveInput): SolveResult {
  const { id, playerId, flash, moves, puzzle } = input;
  const path = getCanonicalMoveKey(moves);

  // Decided here, once: `first` is an event the player has already seen.
  const claimed = !flash && isPathFree(exec, path);
  const stars = getSolveScore(puzzle, {
    moves: moves.length,
    isNewPath: claimed,
    flash,
  });
  const inserted = insertSolution(exec, input, { path, claimed, stars });

  if (inserted) {
    return {
      id,
      isNew: true,
      isNewPath: claimed,
      stars,
      score: bestStars(exec, playerId),
    };
  }

  // A redelivery returns the stored result; a repeat under a new id finds no path.
  const stored = findSolution(exec, input, path);
  const isRedelivery = stored.id === id;
  return {
    id: stored.id,
    isNew: false,
    isNewPath: isRedelivery && stored.claimed === 1,
    stars: isRedelivery
      ? fromStarFlags(stored)
      : getSolveScore(puzzle, { moves: moves.length, isNewPath: false, flash }),
    score: bestStars(exec, playerId),
  };
}

/** False when the id or the player's path is already stored. */
function insertSolution(
  exec: Exec,
  input: SolveInput,
  decided: { path: string; claimed: boolean; stars: ScoreKind[] },
): boolean {
  const { path, claimed, stars } = decided;
  const { id, playerId, name, moves, at } = input;
  const flags = toStarFlags(stars);
  return (
    exec(
      `INSERT INTO solution
         (id, player_id, name, moves, move_count, path, solve, perfect, first, flash, rank, claimed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING RETURNING id`,
      id,
      playerId,
      name,
      encodeMoves(moves),
      moves.length,
      path,
      flags.solve,
      flags.perfect,
      flags.first,
      flags.flash,
      toStarRank(stars),
      claimed ? 1 : 0,
      at,
    ).toArray().length > 0
  );
}

/** No solve has claimed this path yet. */
function isPathFree(exec: Exec, path: string): boolean {
  const [row] = exec<{ free: number }>(
    "SELECT NOT EXISTS (SELECT 1 FROM solution WHERE path = ? AND claimed = 1) AS free",
    path,
  ).toArray();
  return row.free === 1;
}

function findSolution(
  exec: Exec,
  input: SolveInput,
  path: string,
): StoredSolution {
  const { id, playerId, flash } = input;
  const [stored] = exec<StoredSolution>(
    `SELECT id, claimed, solve, perfect, first, flash FROM solution
     WHERE id = ? OR (player_id = ? AND path = ? AND flash = ?)
     ORDER BY id = ? DESC LIMIT 1`,
    id,
    playerId,
    path,
    flash ? 1 : 0,
    id,
  ).toArray();
  return stored;
}

/** A player's best stars on this puzzle: their best single solution's. */
function bestStars(exec: Exec, playerId: string): ScoreKind[] {
  const [best] = exec<Record<ScoreKind, number>>(
    `SELECT solve, perfect, first, flash FROM solution
     WHERE player_id = ? ORDER BY rank DESC LIMIT 1`,
    playerId,
  ).toArray();
  return fromStarFlags(best);
}

export type FeedbackSource = "prompted" | "nudge" | "celebration" | "panel";

export type RatingInput = {
  /** Made by the client, so a redelivered rating is the same rating. */
  id: string;
  playerId: string;
  /** At least one of difficulty and liked is given. */
  difficulty?: "easy" | "right" | "hard";
  liked?: boolean;
  source: FeedbackSource;
  /** Epoch ms. */
  at: number;
};

export type RatingResult = {
  /** False when the rating was already stored or a later one stands. */
  isNew: boolean;
};

/**
 * Records a player's rating; the latest by `at` wins. Pure on `exec`, like
 * `solve`.
 */
export function rate(exec: Exec, input: RatingInput): RatingResult {
  const { id, playerId, difficulty, liked, source, at } = input;
  const changed = exec(
    `INSERT INTO rating (player_id, id, difficulty, liked, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (player_id) DO UPDATE SET
       id = excluded.id,
       difficulty = excluded.difficulty,
       liked = excluded.liked,
       source = excluded.source,
       created_at = excluded.created_at,
       pending = 1
     WHERE excluded.created_at > rating.created_at
     RETURNING id`,
    playerId,
    id,
    difficulty ?? null,
    liked === undefined ? null : liked ? 1 : 0,
    source,
    at,
  ).toArray();
  return { isNew: changed.length > 0 };
}

export type FeedbackInput = {
  /** Made by the client, so a redelivered message is the same message. */
  id: string;
  playerId: string;
  message: string;
  /** Where a reply goes, when the player gave one. */
  replyTo?: string;
  source: FeedbackSource;
  /** Epoch ms. */
  at: number;
};

export type FeedbackResult = {
  /** False when the message was already stored. */
  isNew: boolean;
};

/** Stores a message and flags it for the outbox. Pure on `exec`. */
export function sendFeedback(exec: Exec, input: FeedbackInput): FeedbackResult {
  const { id, playerId, message, replyTo, source, at } = input;
  const inserted = exec(
    `INSERT INTO feedback (id, player_id, message, reply_to, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING RETURNING id`,
    id,
    playerId,
    message,
    replyTo ?? null,
    source,
    at,
  ).toArray();
  return { isNew: inserted.length > 0 };
}
