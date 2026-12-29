import type { Exec, Migration, Row } from "@/db/sql.ts";

/** Append to a DO's migrations: per-row delivery bookkeeping, apart from the record tables. */
export const outboxMigration: Migration = [
  `CREATE TABLE outbox_attempt (
    source TEXT NOT NULL,
    row_id TEXT NOT NULL,
    attempts INTEGER NOT NULL,
    last_error TEXT NOT NULL,
    next_at INTEGER NOT NULL,
    dead INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (source, row_id)
  )`,
];

/** A record table with a `pending` flag; `key` is its unique id column. No BLOB columns: a DO's `JSON.stringify(ArrayBuffer)` is `"{}"`, so a change would go unseen. */
export type OutboxSource = { table: string; key: string };

/** Gets the whole row, as read; throwing or rejecting is a failed delivery. */
export type Deliver = (table: string, row: Row) => Promise<void>;

export type DrainInput = {
  sources: readonly OutboxSource[];
  deliver: Deliver;
  /** Epoch ms. */
  now: number;
};

export type DrainResult = {
  delivered: number;
  failed: number;
  /** Rows that went dead in this drain. */
  dead: number;
  /** When to run again: the earliest deliverable row, or null when none remain. */
  nextAt: number | null;
  /** Set when drain itself failed, for the shell to log. */
  error?: string;
};

/** Attempts before a row stops: a blip is retried, anything longer is not. */
export const maxAttempts = 3;
const batchSize = 50;
const baseDelayMs = 5_000;
const retryDelaysMs = [baseDelayMs, 30_000];

/** 5s after the first failure, 30s after the second. */
function backoff(attempts: number): number {
  return retryDelaysMs[Math.min(attempts, retryDelaysMs.length) - 1];
}

/**
 * Delivers the pending rows that are due, one batch. Never throws. The caller
 * awaits it in `alarm()` and re-arms for `nextAt`.
 */
export async function drain(
  exec: Exec,
  { sources, deliver, now }: DrainInput,
): Promise<DrainResult> {
  const result: DrainResult = {
    delivered: 0,
    failed: 0,
    dead: 0,
    nextAt: null,
  };

  try {
    let budget = batchSize;
    for (const source of sources) {
      if (budget <= 0) break;
      const rows = due(exec, source, { now, limit: budget });
      budget -= rows.length;
      for (const row of rows) {
        // oxlint-disable-next-line no-await-in-loop -- sequential to bound fan-out; each row's check-and-clear follows its own delivery
        await deliverRow(exec, { source, row, deliver, now }, result);
      }
    }
    result.nextAt = nextRun(exec, sources, now);
  } catch (error) {
    // Bad storage must not crash the alarm; try again soon.
    result.error = String(error instanceof Error ? error.message : error);
    result.nextAt = now + baseDelayMs;
  }

  return result;
}

async function deliverRow(
  exec: Exec,
  {
    source,
    row,
    deliver,
    now,
  }: Omit<DrainInput, "sources"> & { source: OutboxSource; row: Row },
  result: DrainResult,
): Promise<void> {
  const id = String(row[source.key]);
  try {
    await deliver(source.table, row);
  } catch (error) {
    const isDead = recordFailure(exec, { source, id, error, now });
    result.failed++;
    if (isDead) result.dead++;
    return;
  }

  exec(
    "DELETE FROM outbox_attempt WHERE source = ? AND row_id = ?",
    source.table,
    id,
  ).toArray();

  // Clear only if the row is as delivered: a change made meanwhile stays pending.
  const current = exec(
    `SELECT * FROM ${source.table} WHERE ${source.key} = ?`,
    id,
  ).toArray()[0];
  if (current && JSON.stringify(current) === JSON.stringify(row)) {
    exec(
      `UPDATE ${source.table} SET pending = 0 WHERE ${source.key} = ?`,
      id,
    ).toArray();
  }
  result.delivered++;
}

/** Records the failure; true when it was the one that killed the row. */
function recordFailure(
  exec: Exec,
  {
    source,
    id,
    error,
    now,
  }: { source: OutboxSource; id: string; error: unknown; now: number },
): boolean {
  const [stored] = exec<{ attempts: number }>(
    "SELECT attempts FROM outbox_attempt WHERE source = ? AND row_id = ?",
    source.table,
    id,
  ).toArray();
  const attempts = (stored?.attempts ?? 0) + 1;
  const isDead = attempts >= maxAttempts;
  const message = String(error instanceof Error ? error.message : error);

  exec(
    `INSERT INTO outbox_attempt (source, row_id, attempts, last_error, next_at, dead)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (source, row_id) DO UPDATE SET
       attempts = excluded.attempts,
       last_error = excluded.last_error,
       next_at = excluded.next_at,
       dead = excluded.dead`,
    source.table,
    id,
    attempts,
    message,
    now + backoff(attempts),
    isDead ? 1 : 0,
  ).toArray();

  return isDead;
}

function due(
  exec: Exec,
  source: OutboxSource,
  { now, limit }: { now: number; limit: number },
): Row[] {
  return exec(
    `SELECT t.* FROM ${source.table} t
     LEFT JOIN outbox_attempt a
       ON a.source = ? AND a.row_id = CAST(t.${source.key} AS TEXT)
     WHERE t.pending = 1 AND (a.row_id IS NULL OR (a.dead = 0 AND a.next_at <= ?))
     LIMIT ?`,
    source.table,
    now,
    limit,
  ).toArray();
}

/** When the deliverable rows next want a run, or null. Drain and a DO's constructor re-arm from it. */
export function nextRun(
  exec: Exec,
  sources: readonly OutboxSource[],
  now: number,
): number | null {
  let next: number | null = null;
  for (const source of sources) {
    const [row] = exec<{ at: number | null }>(
      `SELECT MIN(COALESCE(a.next_at, ?)) AS at FROM ${source.table} t
       LEFT JOIN outbox_attempt a
         ON a.source = ? AND a.row_id = CAST(t.${source.key} AS TEXT)
       WHERE t.pending = 1 AND (a.row_id IS NULL OR a.dead = 0)`,
      now,
      source.table,
    ).toArray();
    if (row?.at != null && (next === null || row.at < next)) next = row.at;
  }
  return next;
}

/**
 * Makes every row of a source deliverable again, dead or not. The caller arms the alarm.
 * @lintignore The recovery step in design.md; nothing calls it yet.
 */
export function restore(exec: Exec, source: OutboxSource): void {
  exec(`UPDATE ${source.table} SET pending = 1`).toArray();
  exec("DELETE FROM outbox_attempt WHERE source = ?", source.table).toArray();
}

/** Makes a source's dead rows deliverable again. The caller arms the alarm. */
export function revive(exec: Exec, source: OutboxSource): void {
  exec(
    "DELETE FROM outbox_attempt WHERE source = ? AND dead = 1",
    source.table,
  ).toArray();
}

export type Undelivered = {
  /** Pending, and still to be tried. */
  waiting: number;
  dead: number;
};

export function countUndelivered(
  exec: Exec,
  source: OutboxSource,
): Undelivered {
  const [row] = exec<Undelivered>(
    `SELECT COUNT(*) - COUNT(a.row_id) + COUNT(CASE a.dead WHEN 0 THEN 1 END) AS waiting,
       COUNT(CASE a.dead WHEN 1 THEN 1 END) AS dead
     FROM ${source.table} t
     LEFT JOIN outbox_attempt a
       ON a.source = ? AND a.row_id = CAST(t.${source.key} AS TEXT)
     WHERE t.pending = 1`,
    source.table,
  ).toArray();
  return row;
}
