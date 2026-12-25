export type SqlValue = string | number | null | ArrayBuffer;

export type Row = Record<string, SqlValue>;

/** Run one statement, get its rows back. A DO's `storage.sql.exec` satisfies it. */
export type Exec = <T extends Row = Row>(
  sql: string,
  ...params: SqlValue[]
) => { toArray(): T[] };

/** A migration is its statements, run in order. */
export type Migration = readonly string[];

/** A migration that moves rows in code. */
export type DataMigration = (exec: Exec) => void;

/** Apply the migrations beyond the stored version. Wrap in a transaction in the caller. */
export function migrate(
  exec: Exec,
  migrations: readonly (Migration | DataMigration)[],
): void {
  exec(
    "CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)",
  ).toArray();
  const [row] = exec<{ version: number }>(
    "SELECT version FROM schema_version",
  ).toArray();
  const current = row?.version ?? 0;

  if (current >= migrations.length) return;

  for (let i = current; i < migrations.length; i++) {
    const migration = migrations[i];
    if (typeof migration === "function") migration(exec);
    else for (const statement of migration) exec(statement).toArray();
  }

  exec("DELETE FROM schema_version").toArray();
  exec(
    "INSERT INTO schema_version (version) VALUES (?)",
    migrations.length,
  ).toArray();
}
