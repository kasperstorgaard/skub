import { migrate, type Exec, type Migration } from "#/db/sql.ts";

/** The RegistryDO's schema; `deleteAll()` drops it, and it runs again. */
export const registryMigrations: readonly Migration[] = [
  [
    // Append-only, so seq (the rowid) is insertion order: the listing cursor.
    `CREATE TABLE player (
      seq INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      legacy INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`,
  ],
];

/** Bring the RegistryDO's tables up to date. */
export function migrateRegistry(exec: Exec): void {
  migrate(exec, registryMigrations);
}

export type RegisteredPlayer = {
  playerId: string;
  /** Imported from Deno: `idFromName(playerId)`; else `idFromString`. */
  legacy: boolean;
  /** Registration time; for an imported player, the import time (Deno users carry none). */
  at: number;
  /** Pass as `after` to continue past this row. */
  cursor: number;
};

/** Appends a player once. A redelivery keeps the row; `legacy` only rises. Pure on `exec`. */
export function register(
  exec: Exec,
  input: { playerId: string; legacy?: boolean; at: number },
): void {
  exec(
    `INSERT INTO player (id, legacy, created_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET legacy = MAX(legacy, excluded.legacy)`,
    input.playerId,
    input.legacy ? 1 : 0,
    input.at,
  ).toArray();
}

/** Players in insertion order, after the cursor. Pure on `exec`. */
export function listPlayers(
  exec: Exec,
  { after = 0, limit }: { after?: number; limit: number },
): RegisteredPlayer[] {
  const rows = exec<{
    seq: number;
    id: string;
    legacy: number;
    created_at: number;
  }>(
    `SELECT seq, id, legacy, created_at FROM player
     WHERE seq > ? ORDER BY seq LIMIT ?`,
    after,
    limit,
  ).toArray();

  return rows.map((row) => ({
    playerId: row.id,
    legacy: row.legacy === 1,
    at: row.created_at,
    cursor: row.seq,
  }));
}
