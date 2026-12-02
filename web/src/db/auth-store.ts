import { migrate, type Exec, type Migration } from "#/db/sql.ts";

/** The SubDO's and LegacySessionDO's schema; `deleteAll()` drops it, and it runs again. */
const authMigrations: readonly Migration[] = [
  [
    // The object's one mapping to a player id.
    `CREATE TABLE link (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      player_id TEXT NOT NULL
    )`,
  ],
];

/** Bring an auth object's tables up to date. */
export function migrateAuth(exec: Exec): void {
  migrate(exec, authMigrations);
}

/** Sets the mapping, once per object until unlinked; returns the winning player id. Pure on `exec`. */
export function link(exec: Exec, playerId: string): string {
  exec(
    "INSERT INTO link (id, player_id) VALUES (1, ?) ON CONFLICT DO NOTHING",
    playerId,
  ).toArray();
  return get(exec)!;
}

/** The linked player id, or undefined. Pure on `exec`. */
export function get(exec: Exec): string | undefined {
  const [row] = exec<{ player_id: string }>(
    "SELECT player_id FROM link WHERE id = 1",
  ).toArray();
  return row?.player_id;
}

/** Clears a legacy-session object's mapping at logout; a sub mapping is never cleared. Pure on `exec`. */
export function unlink(exec: Exec): void {
  exec("DELETE FROM link WHERE id = 1").toArray();
}
