import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  gameFeedbackMigrations,
  migrateGameFeedback,
  sendGameFeedback,
  sendSubmission,
  importFeedback,
} from "./game-feedback-store.ts";
test("game feedback is stored and flagged for the outbox", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendGameFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "f1",
      playerId: "p1",
      message: "Love it",
      source: "panel",
      at: 1000,
    },
  );

  const result = db
    .query("SELECT id, name, message, pending FROM feedback")
    .all();

  assertEquals(result, [
    { id: "f1", name: null, message: "Love it", pending: 1 },
  ]);
});

test("redelivered game feedback changes nothing, even with a later time", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendGameFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "f1",
      playerId: "p1",
      message: "Love it",
      source: "panel",
      at: 1000,
    },
  );
  sendGameFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "f1",
      playerId: "p1",
      message: "Love it",
      source: "panel",
      at: 2000,
    },
  );

  const result = db.query("SELECT id, created_at FROM feedback").all();

  assertEquals(result, [{ id: "f1", created_at: 1000 }]);
});

test("redelivered game feedback reports it was not new", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  sendGameFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "f1",
      playerId: "p1",
      message: "Love it",
      source: "panel",
      at: 1000,
    },
  );

  const result = sendGameFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "f1",
      playerId: "p1",
      message: "Love it",
      source: "panel",
      at: 2000,
    },
  );

  assertEquals(result, { isNew: false });
});

test("feedback stored before the delivery step is settled by it", () => {
  const db = new Database(":memory:");
  for (const statement of gameFeedbackMigrations[0]) db.run(statement);
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (1)");
  db.run(
    "INSERT INTO feedback (id, player_id, message, source, created_at) VALUES ('old', 'p1', 'Before', 'panel', 1000)",
  );

  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = db.query("SELECT id, pending FROM feedback").all();
  assertEquals(result, [{ id: "old", pending: 0 }]);
});

test("a submitted board is stored and flagged for the outbox", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  sendSubmission(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      playerId: "p1",
      message: "Try this",
      puzzleName: "Corner turn",
      puzzleSlug: "corner-turn",
      minMoves: 2,
      markdown: "# Corner turn",
      at: 1000,
    },
  );

  const result = db
    .query("SELECT id, name, puzzle_name, min_moves, pending FROM submission")
    .all();

  assertEquals(result, [
    {
      id: "s1",
      name: null,
      puzzle_name: "Corner turn",
      min_moves: 2,
      pending: 1,
    },
  ]);
});

test("a redelivered submission reports it was not new", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const input = {
    id: "s1",
    playerId: "p1",
    message: "",
    puzzleName: "Corner turn",
    puzzleSlug: "corner-turn",
    minMoves: 2,
    markdown: "# Corner turn",
    at: 1000,
  };
  sendSubmission(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    input,
  );

  const result = sendSubmission(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { ...input, at: 2000 },
  );

  assertEquals(result, { isNew: false });
});

test("imported feedback is never pending, so never emailed", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  importFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "f1",
        playerId: "p1",
        message: "Hi",
        source: "panel",
        at: 1,
      },
    ],
  );

  const result = db.query("SELECT pending FROM feedback").all();
  assertEquals(result, [{ pending: 0 }]);
});

test("feedback imported twice is stored once", () => {
  const db = new Database(":memory:");
  migrateGameFeedback((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  importFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "f1",
        playerId: "p1",
        message: "Hi",
        source: "panel",
        at: 1,
      },
    ],
  );
  importFeedback(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        id: "f1",
        playerId: "p1",
        message: "Hi",
        source: "panel",
        at: 1,
      },
    ],
  );

  const result = db.query("SELECT id FROM feedback").all();
  assertEquals(result, [{ id: "f1" }]);
});
