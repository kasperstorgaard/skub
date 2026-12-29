import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import type { FeedbackSource } from "@/game/feedback.ts";
import type { ImportedFeedback } from "@/server/deno-backup.ts";

/** The FeedbackDO's schema; `deleteAll()` drops it, and it runs again. */
export const gameFeedbackMigrations: readonly Migration[] = [
  [
    // One row per submission; the email is built from it, so nothing is read back.
    `CREATE TABLE feedback (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT,
      message TEXT NOT NULL,
      reply_to TEXT,
      source TEXT NOT NULL,
      page TEXT,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    "CREATE INDEX feedback_pending ON feedback (pending) WHERE pending = 1",
  ],
  // Feedback stored before emailing existed is not sent: the first drain stays quiet.
  ["UPDATE feedback SET pending = 0"],
  [
    // A board sent in: the email is built from the row, the markdown is its attachment.
    `CREATE TABLE submission (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT,
      reply_to TEXT,
      message TEXT NOT NULL,
      puzzle_name TEXT NOT NULL,
      puzzle_slug TEXT NOT NULL,
      min_moves INTEGER NOT NULL,
      markdown TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    "CREATE INDEX submission_pending ON submission (pending) WHERE pending = 1",
  ],
];

/**
 * Bring a FeedbackDO's tables up to date.
 * @lintignore Its store test builds the tables with it.
 */
export function migrateGameFeedback(exec: Exec): void {
  migrate(exec, gameFeedbackMigrations);
}

export type GameFeedbackInput = {
  /** Made by the client, so a redelivered message is the same message. */
  id: string;
  playerId: string;
  /** Unset when the player chose to stay anonymous. */
  name?: string;
  message: string;
  replyTo?: string;
  source: FeedbackSource;
  /** The page it was sent from, for the email. */
  page?: string;
  /** Epoch ms. */
  at: number;
};

export type GameFeedbackResult = {
  /** False when the message was already stored: nothing changed. */
  isNew: boolean;
};

/** Stores a message and flags it for the outbox. Pure on `exec`. */
export function sendGameFeedback(
  exec: Exec,
  input: GameFeedbackInput,
): GameFeedbackResult {
  const { id, playerId, name, message, replyTo, source, page, at } = input;
  const inserted = exec(
    `INSERT INTO feedback (id, player_id, name, message, reply_to, source, page, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING RETURNING id`,
    id,
    playerId,
    name ?? null,
    message,
    replyTo ?? null,
    source,
    page ?? null,
    at,
  ).toArray();
  return { isNew: inserted.length > 0 };
}

/** Past messages: never pending, so the outbox emails none of them again. */
export function importFeedback(
  exec: Exec,
  feedback: readonly ImportedFeedback[],
): void {
  for (const { id, playerId, message, source, at } of feedback) {
    exec(
      `INSERT INTO feedback (id, player_id, message, source, created_at, pending)
       VALUES (?, ?, ?, ?, ?, 0)
       ON CONFLICT DO NOTHING`,
      id,
      playerId,
      message!,
      source,
      at,
    ).toArray();
  }
}

/** The player of each past message that isn't stored as theirs. */
export function checkFeedback(
  exec: Exec,
  feedback: readonly ImportedFeedback[],
): string[] {
  return feedback
    .filter(
      ({ id, playerId }) =>
        exec(
          "SELECT 1 FROM feedback WHERE id = ? AND player_id = ?",
          id,
          playerId,
        ).toArray().length === 0,
    )
    .map(({ playerId }) => playerId);
}

export type SubmissionInput = {
  /** Made by the client, so a redelivered post is the same submission. */
  id: string;
  playerId: string;
  /** Unset when the player chose to stay anonymous. */
  name?: string;
  replyTo?: string;
  message: string;
  puzzleName: string;
  puzzleSlug: string;
  /** 0 when the solve never found a length. */
  minMoves: number;
  markdown: string;
  /** Epoch ms. */
  at: number;
};

/** Stores a board sent in and flags it for the outbox. Pure on `exec`. */
export function sendSubmission(
  exec: Exec,
  input: SubmissionInput,
): GameFeedbackResult {
  const { id, playerId, name, replyTo, message, markdown, at } = input;
  const { puzzleName, puzzleSlug, minMoves } = input;
  const inserted = exec(
    `INSERT INTO submission (id, player_id, name, reply_to, message, puzzle_name, puzzle_slug, min_moves, markdown, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING RETURNING id`,
    id,
    playerId,
    name ?? null,
    replyTo ?? null,
    message,
    puzzleName,
    puzzleSlug,
    minMoves,
    markdown,
    at,
  ).toArray();
  return { isNew: inserted.length > 0 };
}
