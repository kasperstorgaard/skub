import { migrate, type Exec, type Migration } from "@/db/sql.ts";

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

/**
 * Bring the RegistryDO's tables up to date.
 * @lintignore Its store test builds the tables with it.
 */
export function migrateRegistry(exec: Exec): void {
  migrate(exec, registryMigrations);
}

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
