import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import type { ImportedLogin, ImportedSession } from "@/server/deno-backup.ts";

/** The auth directory's schema, one singleton object; `deleteAll()` drops it, and it runs again. */
export const authMigrations: readonly Migration[] = [
  [
    // Auth0 sub to player id; only the import overwrites it.
    `CREATE TABLE sub (
      sub TEXT PRIMARY KEY,
      player_id TEXT NOT NULL
    )`,
    "CREATE INDEX sub_player ON sub (player_id)",
    // Legacy session id to player id; written by the import, cleared at logout.
    `CREATE TABLE legacy_session (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL
    )`,
    "CREATE INDEX legacy_session_player ON legacy_session (player_id)",
  ],
  [
    // The PKCE handshake, one-time: deleted on consume.
    `CREATE TABLE oauth_state (
      state TEXT PRIMARY KEY,
      code_verifier TEXT NOT NULL,
      return_to TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    )`,
  ],
];

/** Bring the directory's tables up to date. */
export function migrateAuth(exec: Exec): void {
  migrate(exec, authMigrations);
}

/** Maps a sub to a player once, never overwritten; returns the winning player id. Pure on `exec`. */
export function linkSub(exec: Exec, sub: string, playerId: string): string {
  exec(
    "INSERT INTO sub (sub, player_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
    sub,
    playerId,
  ).toArray();
  return findSub(exec, sub)!;
}

/** The player a sub maps to, or undefined. Pure on `exec`. */
export function findSub(exec: Exec, sub: string): string | undefined {
  const [row] = exec<{ player_id: string }>(
    "SELECT player_id FROM sub WHERE sub = ?",
    sub,
  ).toArray();
  return row?.player_id;
}

/** Every sub mapped to a player. Pure on `exec`. */
export function subsOf(exec: Exec, playerId: string): string[] {
  return exec<{ sub: string }>(
    "SELECT sub FROM sub WHERE player_id = ? ORDER BY sub",
    playerId,
  )
    .toArray()
    .map((row) => row.sub);
}

/** Maps a legacy session to a player once, never overwritten; returns the winning player id. Pure on `exec`. */
export function linkLegacySession(
  exec: Exec,
  id: string,
  playerId: string,
): string {
  exec(
    "INSERT INTO legacy_session (id, player_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
    id,
    playerId,
  ).toArray();
  return findLegacySession(exec, id)!;
}

/** The player a legacy session maps to, or undefined. Pure on `exec`. */
export function findLegacySession(exec: Exec, id: string): string | undefined {
  const [row] = exec<{ player_id: string }>(
    "SELECT player_id FROM legacy_session WHERE id = ?",
    id,
  ).toArray();
  return row?.player_id;
}

export type DirectoryImport = {
  logins: readonly ImportedLogin[];
  sessions: readonly ImportedSession[];
};

/** The old app's logins and sessions, over any mapping made here. */
export function importDirectory(
  exec: Exec,
  { logins, sessions }: DirectoryImport,
): void {
  for (const { sub, playerId } of logins) {
    exec(
      `INSERT INTO sub (sub, player_id) VALUES (?, ?)
       ON CONFLICT (sub) DO UPDATE SET player_id = excluded.player_id
       WHERE player_id <> excluded.player_id`,
      sub,
      playerId,
    ).toArray();
  }
  for (const { id, playerId } of sessions) {
    exec(
      `INSERT INTO legacy_session (id, player_id) VALUES (?, ?)
       ON CONFLICT (id) DO UPDATE SET player_id = excluded.player_id
       WHERE player_id <> excluded.player_id`,
      id,
      playerId,
    ).toArray();
  }
}

/** The player of each login and session that isn't on them. */
export type DirectoryCheck = { logins: string[]; sessions: string[] };

export function checkDirectory(
  exec: Exec,
  { logins, sessions }: DirectoryImport,
): DirectoryCheck {
  return {
    logins: logins
      .filter(({ sub, playerId }) => findSub(exec, sub) !== playerId)
      .map(({ playerId }) => playerId),
    sessions: sessions
      .filter(({ id, playerId }) => findLegacySession(exec, id) !== playerId)
      .map(({ playerId }) => playerId),
  };
}

/** Clears a legacy session at logout; a sub mapping is never cleared. Pure on `exec`. */
export function unlinkLegacySession(exec: Exec, id: string): void {
  exec("DELETE FROM legacy_session WHERE id = ?", id).toArray();
}

export type OAuthState = { codeVerifier: string; returnTo: string };

/** Saves a login handshake until `expiresAt` (epoch ms). Pure on `exec`. */
export function saveOAuthState(
  exec: Exec,
  {
    state,
    codeVerifier,
    returnTo,
    expiresAt,
  }: OAuthState & { state: string; expiresAt: number },
): void {
  // Login is unauthenticated: sweep expired rows so the table can't grow forever.
  exec("DELETE FROM oauth_state WHERE expires_at <= ?", Date.now()).toArray();
  exec(
    "INSERT INTO oauth_state (state, code_verifier, return_to, expires_at) VALUES (?, ?, ?, ?)",
    state,
    codeVerifier,
    returnTo,
    expiresAt,
  ).toArray();
}

/** Takes a handshake once; undefined when missing, used or expired at `now`. Pure on `exec`. */
export function consumeOAuthState(
  exec: Exec,
  state: string,
  now: number,
): OAuthState | undefined {
  const [row] = exec<{
    code_verifier: string;
    return_to: string;
    expires_at: number;
  }>(
    "DELETE FROM oauth_state WHERE state = ? RETURNING code_verifier, return_to, expires_at",
    state,
  ).toArray();
  if (!row || row.expires_at <= now) return undefined;
  return { codeVerifier: row.code_verifier, returnTo: row.return_to };
}
