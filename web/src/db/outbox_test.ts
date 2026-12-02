import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import { drain, outboxMigration, restore } from "./outbox.ts";

test("a delivered row is no longer pending", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {},
      now: 1000,
    },
  );

  const result = db.query("SELECT pending FROM rating").all();
  assertEquals(result, [{ pending: 0 }]);
});

test("a failing delivery records an attempt and backs off", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {
        throw new Error("down");
      },
      now: 1000,
    },
  );

  const stored = db
    .query("SELECT attempts, last_error, next_at, dead FROM outbox_attempt")
    .all();
  assertEquals(stored, [
    { attempts: 1, last_error: "down", next_at: 6000, dead: 0 },
  ]);
});

test("a row goes dead after the max attempts", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  db.run("INSERT INTO outbox_attempt VALUES ('rating', 'p1', 7, 'down', 0, 0)");
  const result = await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {
        throw new Error("down");
      },
      now: 1e12,
    },
  );

  assertEquals(result, { delivered: 0, failed: 1, dead: 1, nextAt: null });
});

test("a dead row is skipped", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  db.run("INSERT INTO outbox_attempt VALUES ('rating', 'p1', 8, 'down', 0, 1)");
  let calls = 0;
  await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {
        calls++;
      },
      now: 1e12,
    },
  );

  assertEquals(calls, 0);
});

test("a throwing deliver does not make drain throw", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  const result = await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: () => {
        throw new Error("sync boom");
      },
      now: 1000,
    },
  );

  assertEquals(result.failed, 1);
});

test("the next run is the earliest back-off", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  const result = await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {
        throw new Error("down");
      },
      now: 1000,
    },
  );

  assertEquals(result.nextAt, 6000);
});

test("nothing pending means no next run", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  const result = await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {},
      now: 1000,
    },
  );

  assertEquals(result.nextAt, null);
});

test("a restored dead row is delivered again", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  db.run("INSERT INTO outbox_attempt VALUES ('rating', 'p1', 8, 'down', 0, 1)");
  restore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { table: "rating", key: "player_id" },
    "p1",
  );
  const result = await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {},
      now: 1000,
    },
  );

  assertEquals(result.delivered, 1);
});

test("a row changed during delivery stays pending", async () => {
  const db = new Database(":memory:");
  db.run(
    "CREATE TABLE rating (player_id TEXT PRIMARY KEY, difficulty TEXT, pending INTEGER NOT NULL DEFAULT 1)",
  );
  db.run(outboxMigration[0]);
  db.run("INSERT INTO rating (player_id, difficulty) VALUES ('p1', 'easy')");
  await drain(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      sources: [{ table: "rating", key: "player_id" }],
      deliver: async () => {
        db.run("UPDATE rating SET difficulty = 'hard', pending = 1");
      },
      now: 1000,
    },
  );

  const result = db.query("SELECT pending FROM rating").all();
  assertEquals(result, [{ pending: 1 }]);
});
