import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import type { FeedbackSource } from "@/game/feedback.ts";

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
];

/** Bring a FeedbackDO's tables up to date. */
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
