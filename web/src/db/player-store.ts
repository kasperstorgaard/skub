import { migrate, type Exec, type Migration } from "#/db/sql.ts";
import type { Progress } from "#/game/progress.ts";
import {
  decodeScoreKinds,
  withEarned,
  type ScoreProgress,
} from "#/game/score.ts";
import type { SkillLevel } from "#/game/types.ts";

/** The PlayerDO's schema; `deleteAll()` drops it, and it runs again. */
const playerMigrations: readonly Migration[] = [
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
    // Deno allows several Auth0 subs on one player.
    `CREATE TABLE player_sub (sub TEXT PRIMARY KEY)`,
    // Imported Deno sessions sit beside new ones, so logout and reset find both.
    `CREATE TABLE session (
      id TEXT PRIMARY KEY,
      sub TEXT NOT NULL,
      legacy INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )`,
    // The projection of the player's solves, by the PuzzleDO's solution id.
    `CREATE TABLE solve (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL,
      moves INTEGER NOT NULL,
      flash INTEGER NOT NULL,
      stars INTEGER NOT NULL,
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
];

/** Bring a PlayerDO's tables up to date. */
export function migratePlayer(exec: Exec): void {
  migrate(exec, playerMigrations);
}

export type Profile = {
  name: string | null;
  skillLevel: SkillLevel | null;
  theme: string;
  email: string | null;
  /** The editor draft, as the caller serialised it. */
  draft: string | null;
};

export function getProfile(exec: Exec): Profile {
  const [row] = exec<{
    name: string | null;
    skill: SkillLevel | null;
    theme: string;
    email: string | null;
    draft: string | null;
  }>("SELECT name, skill, theme, email, draft FROM profile").toArray();
  const { skill, ...rest } = row;
  return { ...rest, skillLevel: skill };
}

export type ProfilePatch = Partial<
  Pick<Profile, "skillLevel" | "theme" | "email" | "draft">
>;

/** Sets the given fields; the rest stay. Names have their own operation. */
export function patchProfile(exec: Exec, patch: ProfilePatch): void {
  const { skillLevel, theme, email, draft } = patch;
  exec(
    `UPDATE profile SET
       skill = CASE WHEN ? THEN ? ELSE skill END,
       theme = COALESCE(?, theme),
       email = CASE WHEN ? THEN ? ELSE email END,
       draft = CASE WHEN ? THEN ? ELSE draft END`,
    skillLevel !== undefined ? 1 : 0,
    skillLevel ?? null,
    theme ?? null,
    email !== undefined ? 1 : 0,
    email ?? null,
    draft !== undefined ? 1 : 0,
    draft ?? null,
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

/** Links an Auth0 `sub` to the player; true when this added it. */
export function linkSub(exec: Exec, sub: string): boolean {
  return (
    exec(
      "INSERT INTO player_sub (sub) VALUES (?) ON CONFLICT DO NOTHING RETURNING sub",
      sub,
    ).toArray().length > 0
  );
}

/** The linked subs, in link order. */
export function listSubs(exec: Exec): string[] {
  return exec<{ sub: string }>("SELECT sub FROM player_sub ORDER BY rowid")
    .toArray()
    .map((row) => row.sub);
}

export type Session = {
  id: string;
  sub: string;
  /** Imported from the Deno app. */
  legacy: boolean;
  /**
   * Epoch ms. Deno sessions have no timestamp: the import passes the import
   * time.
   */
  at: number;
};

/** Stores a session; a repeat of the same id changes nothing. */
export function createSession(exec: Exec, session: Session): void {
  exec(
    `INSERT INTO session (id, sub, legacy, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT DO NOTHING`,
    session.id,
    session.sub,
    session.legacy ? 1 : 0,
    session.at,
  ).toArray();
}

export function getSession(exec: Exec, id: string): Session | null {
  const [row] = exec<{
    id: string;
    sub: string;
    legacy: number;
    created_at: number;
  }>(
    "SELECT id, sub, legacy, created_at FROM session WHERE id = ?",
    id,
  ).toArray();
  if (!row) return null;
  return {
    id: row.id,
    sub: row.sub,
    legacy: row.legacy === 1,
    at: row.created_at,
  };
}

/** Every session, legacy ones included, for the reset to find auth objects. */
export function listSessions(exec: Exec): Session[] {
  return exec<{
    id: string;
    sub: string;
    legacy: number;
    created_at: number;
  }>("SELECT id, sub, legacy, created_at FROM session ORDER BY rowid")
    .toArray()
    .map((row) => ({
      id: row.id,
      sub: row.sub,
      legacy: row.legacy === 1,
      at: row.created_at,
    }));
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
  moves: number;
  flash: boolean;
  /** The solution's stars, as `encodeScoreKinds` bits. */
  stars: number;
  /** Epoch ms. */
  at: number;
};

/**
 * Records a solve. Best moves and stars are read from the rows, so order and
 * redelivery change nothing. Pure on `exec`.
 */
export function projectSolve(exec: Exec, row: SolveProjection): void {
  exec(
    `INSERT INTO solve (id, slug, moves, flash, stars, created_at)
     VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
    row.id,
    row.slug,
    row.moves,
    row.flash ? 1 : 0,
    row.stars,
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

export type ProgressRead = {
  progress: Progress;
  score: ScoreProgress;
  rated: string[];
};

/**
 * What the progress cookie is rebuilt from: best moves per puzzle (Flash
 * apart), best stars, rated puzzles. A read; it writes nothing.
 */
export function readProgress(exec: Exec): ProgressRead {
  const progress: Progress = {};
  const best = exec<{ slug: string; moves: number }>(
    "SELECT slug, MIN(moves) AS moves FROM solve WHERE flash = 0 GROUP BY slug",
  ).toArray();
  for (const { slug, moves } of best) progress[slug] = moves;

  const score: ScoreProgress = {};
  const solves = exec<{ slug: string; stars: number }>(
    "SELECT slug, stars FROM solve ORDER BY created_at, id",
  ).toArray();
  for (const { slug, stars } of solves) {
    score[slug] = withEarned(score[slug] ?? [], decodeScoreKinds(stars));
  }

  const rated = exec<{ slug: string }>(
    "SELECT slug FROM rated_puzzle ORDER BY slug",
  ).toArray();

  return { progress, score, rated: rated.map((row) => row.slug) };
}

/** True until the registration is delivered to the RegistryDO. */
export function isRegistrationPending(exec: Exec): boolean {
  const [row] = exec<{ pending: number }>(
    "SELECT pending FROM registration",
  ).toArray();
  return row.pending === 1;
}
