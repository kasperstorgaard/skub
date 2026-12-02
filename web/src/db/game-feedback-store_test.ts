import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  migrateGameFeedback,
  sendGameFeedback,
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
