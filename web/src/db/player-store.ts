import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { fromStarFlags, toStarFlags, toStarRank } from "@/db/stars.ts";
import type { Level } from "@/game/levels.ts";
import type { StoredProgress } from "@/game/progress.ts";
import type { ScoreKind } from "@/game/score.ts";
import type { ImportedPlayer } from "@/server/deno-backup.ts";

/** The PlayerDO's schema; `deleteAll()` drops it, and it runs again. */
export const playerMigrations: readonly Migration[] = [
  [
    // One row; the migration makes it, so every update finds it.
    `CREATE TABLE profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT,
      skill TEXT,
      theme TEXT NOT NULL,
      email TEXT,
      draft TEXT
    )`,
    "INSERT INTO profile (id, theme) VALUES (1, 'skub')",
    `CREATE TABLE session (
      id TEXT PRIMARY KEY,
      sub TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`,
    // The projection of the player's solves, by the PuzzleDO's solution id.
    `CREATE TABLE solve (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL,
      move_count INTEGER NOT NULL,
      solve INTEGER NOT NULL,
      perfect INTEGER NOT NULL,
      first INTEGER NOT NULL,
      flash INTEGER NOT NULL, -- keeps Flash out of best moves; is the Flash star
      rank INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`,
    "CREATE INDEX solve_by_slug ON solve (slug)",
    `CREATE TABLE rated_puzzle (
      slug TEXT PRIMARY KEY,
      feedback_id TEXT NOT NULL
    )`,
    // Appended to the RegistryDO once, through the outbox.
    `CREATE TABLE registration (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    "INSERT INTO registration (id) VALUES (1)",
  ],
  // A solve's level. Flash solves and rows from before levels have none;
  // redelivery never overwrites, so old rows stay null.
  ["ALTER TABLE solve ADD COLUMN level TEXT"],
  ["ALTER TABLE profile ADD COLUMN hard_mode INTEGER NOT NULL DEFAULT 0"],
  // `skill` is left unread until cleanup.
  ["ALTER TABLE profile ADD COLUMN tutorial_done INTEGER NOT NULL DEFAULT 0"],
  ["ALTER TABLE profile ADD COLUMN level TEXT"],
];

/** Bring a PlayerDO's tables up to date. */
export function migratePlayer(exec: Exec): void {
  migrate(exec, playerMigrations);
}

export type Profile = {
  name: string | null;
  theme: string;
  email: string | null;
  /** The level last picked: a bare puzzle URL opens at it. */
  level: Level | null;
  /** A bare puzzle URL goes straight to the top level. */
  hardMode: boolean;
  /** Set by the tutorial, on a solve or on "I'm ready". */
  tutorialDone: boolean;
  /** The editor draft, as the caller serialised it. */
  draft: string | null;
};

export function getProfile(exec: Exec): Profile {
  const [row] = exec<{
    name: string | null;
    theme: string;
    email: string | null;
    draft: string | null;
    level: Level | null;
    hard_mode: number;
    tutorial_done: number;
  }>(
    `SELECT name, theme, email, draft, level, hard_mode, tutorial_done
     FROM profile`,
  ).toArray();
  const { hard_mode, tutorial_done, ...rest } = row;
  return {
    ...rest,
    hardMode: hard_mode === 1,
    tutorialDone: tutorial_done === 1,
  };
}

export type ProfilePatch = Partial<
  Pick<
    Profile,
    "theme" | "email" | "draft" | "level" | "hardMode" | "tutorialDone"
  >
>;

/** Sets the given fields; the rest stay. Names have their own operation. */
export function patchProfile(exec: Exec, patch: ProfilePatch): void {
  const { theme, email, draft, level, hardMode, tutorialDone } = patch;
  exec(
    `UPDATE profile SET
       theme = COALESCE(?, theme),
       email = CASE WHEN ? THEN ? ELSE email END,
       draft = CASE WHEN ? THEN ? ELSE draft END,
       level = COALESCE(?, level),
       hard_mode = COALESCE(?, hard_mode),
       tutorial_done = COALESCE(?, tutorial_done)`,
    theme ?? null,
    email !== undefined ? 1 : 0,
    email ?? null,
    draft !== undefined ? 1 : 0,
    draft ?? null,
    level ?? null,
    hardMode === undefined ? null : Number(hardMode),
    tutorialDone === undefined ? null : Number(tutorialDone),
  ).toArray();
}

/** Names are permanent: true when this set the name, false when one stands. */
export function setName(exec: Exec, name: string): boolean {
  return (
    exec(
      "UPDATE profile SET name = ? WHERE name IS NULL RETURNING id",
      name,
    ).toArray().length > 0
  );
}

export type Session = {
  id: string;
  sub: string;
  /**
   * Epoch ms. Deno sessions have no timestamp: the import passes the import
   * time.
   */
  at: number;
};

/** Stores a session; a repeat of the same id changes nothing. */
export function createSession(exec: Exec, session: Session): void {
  exec(
    `INSERT INTO session (id, sub, created_at) VALUES (?, ?, ?)
     ON CONFLICT DO NOTHING`,
    session.id,
    session.sub,
    session.at,
  ).toArray();
}

export function getSession(exec: Exec, id: string): Session | null {
  const [row] = exec<Session>(
    "SELECT id, sub, created_at AS at FROM session WHERE id = ?",
    id,
  ).toArray();
  return row ?? null;
}

export function listSessions(exec: Exec): Session[] {
  return exec<Session>(
    "SELECT id, sub, created_at AS at FROM session ORDER BY rowid",
  ).toArray();
}

export type PlayerImport = {
  player: Omit<ImportedPlayer, "id">;
  sessions: readonly Pick<Session, "id" | "sub">[];
  /** Epoch ms, for the sessions. */
  at: number;
};

/** The old app's player: what it has wins, the name too; the rest stays. */
export function importPlayer(
  exec: Exec,
  { player, sessions, at }: PlayerImport,
): void {
  const { name, ...patch } = player;
  patchProfile(exec, patch);
  exec("UPDATE profile SET name = COALESCE(?, name)", name ?? null).toArray();
  for (const { id, sub } of sessions) createSession(exec, { id, sub, at });
}

export type PlayerCheck = {
  isNameWrong: boolean;
  missingSessions: number;
  /** Not yet in the registry: still to be told, or given up on. */
  isUnregistered: boolean;
  isProfileWrong: boolean;
};

const COMPARED = ["theme", "email", "draft", "tutorialDone"] as const;

/** Whether a field the old app has set differs here. */
export function isProfileWrong(
  stored: Partial<Profile>,
  expected: PlayerImport["player"],
): boolean {
  return COMPARED.some(
    (key) => expected[key] != null && stored[key] !== expected[key],
  );
}

/** What of the old app's player isn't here. */
export function checkPlayer(
  exec: Exec,
  { player, sessions }: Pick<PlayerImport, "player" | "sessions">,
): PlayerCheck {
  const { name } = player;
  const profile = getProfile(exec);
  return {
    isNameWrong: Boolean(name) && profile.name !== name,
    missingSessions: sessions.filter(
      ({ id, sub }) => getSession(exec, id)?.sub !== sub,
    ).length,
    isUnregistered: isRegistrationPending(exec),
    isProfileWrong: isProfileWrong(profile, player),
  };
}

export function deleteSession(exec: Exec, id: string): void {
  exec("DELETE FROM session WHERE id = ?", id).toArray();
}

/** A PuzzleDO solution, with the puzzle it belongs to. */
export type SolveProjection = {
  /** The solution id: a redelivery is the same row. */
  id: string;
  slug: string;
  /** The move count, Flash start included. */
  moveCount: number;
  flash: boolean;
  /** The level played; unset for Flash solves and solves from before levels. */
  level: Level | null;
  /** The solution's stars. */
  stars: ScoreKind[];
  /** Epoch ms. */
  at: number;
};

/**
 * Records a solve. Bests are read from the rows, so order and redelivery
 * change nothing. Pure on `exec`.
 */
export function projectSolve(exec: Exec, row: SolveProjection): void {
  const flags = toStarFlags(row.stars);
  exec(
    `INSERT INTO solve
       (id, slug, move_count, level, solve, perfect, first, flash, rank, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
    row.id,
    row.slug,
    row.moveCount,
    row.level,
    flags.solve,
    flags.perfect,
    flags.first,
    row.flash ? 1 : 0,
    toStarRank(row.stars),
    row.at,
  ).toArray();
}

/** A PuzzleDO feedback row, as far as the rated set needs it. */
export type FeedbackProjection = {
  /** The feedback id: a redelivery is the same row. */
  id: string;
  slug: string;
  /** The row carries a rating, not only a message. */
  hasRating: boolean;
};

/** Adds the puzzle to the rated set when the row rates it; never removes. */
export function projectRated(exec: Exec, row: FeedbackProjection): void {
  if (!row.hasRating) return;
  exec(
    `INSERT INTO rated_puzzle (slug, feedback_id) VALUES (?, ?)
     ON CONFLICT DO NOTHING`,
    row.slug,
    row.id,
  ).toArray();
}

/**
 * What the progress cookie is rebuilt from: the fewest moves and best stars
 * per puzzle and level (Flash apart), the Flash stars, rated puzzles. A level
 * of null is a solve from before levels. A read; it writes nothing.
 */
export function readProgress(exec: Exec): StoredProgress {
  const best = exec<{ slug: string; level: Level | null; moves: number }>(
    `SELECT slug, level, MIN(move_count) AS moves FROM solve
     WHERE flash = 0 GROUP BY slug, level`,
  ).toArray();

  // Equal ranks are the same star set, so a tie repeats the same flags.
  const stars = exec<{
    slug: string;
    level: Level | null;
    solve: number;
    perfect: number;
    first: number;
    flash: number;
  }>(
    `SELECT slug, level, solve, perfect, first, flash FROM solve AS s
     WHERE flash = 0 AND rank = (
       SELECT MAX(rank) FROM solve
       WHERE flash = 0 AND slug = s.slug AND level IS s.level
     )`,
  ).toArray();

  const flash = exec<{ slug: string }>(
    "SELECT DISTINCT slug FROM solve WHERE flash = 1 ORDER BY slug",
  ).toArray();

  const rated = exec<{ slug: string }>(
    "SELECT slug FROM rated_puzzle ORDER BY slug",
  ).toArray();

  return {
    best,
    stars: stars.map((row) => ({
      slug: row.slug,
      level: row.level,
      kinds: fromStarFlags(row),
    })),
    flash: flash.map((row) => row.slug),
    rated: rated.map((row) => row.slug),
  };
}

/** True until the registration is delivered to the RegistryDO. */
export function isRegistrationPending(exec: Exec): boolean {
  const [row] = exec<{ pending: number }>(
    "SELECT pending FROM registration",
  ).toArray();
  return row.pending === 1;
}
