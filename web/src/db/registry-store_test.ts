import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import { migrateRegistry, register } from "./registry-store.ts";

test("a registered player is stored", () => {
  const db = new Database(":memory:");
  migrateRegistry((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", at: 100 },
  );

  const result = db.query("SELECT id, legacy, created_at FROM player").all();

  assertEquals(result, [{ id: "p1", legacy: 0, created_at: 100 }]);
});

test("a redelivered registration changes nothing", () => {
  const db = new Database(":memory:");
  migrateRegistry((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", at: 100 },
  );
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", at: 200 },
  );

  const result = db.query("SELECT id, legacy, created_at FROM player").all();

  assertEquals(result, [{ id: "p1", legacy: 0, created_at: 100 }]);
});

test("a legacy registration is flagged", () => {
  const db = new Database(":memory:");
  migrateRegistry((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "old", legacy: true, at: 100 },
  );

  const result = db.query("SELECT legacy FROM player").all();

  assertEquals(result, [{ legacy: 1 }]);
});

test("a later legacy registration upgrades a new one", () => {
  const db = new Database(":memory:");
  migrateRegistry((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", at: 100 },
  );
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", legacy: true, at: 200 },
  );

  const result = db.query("SELECT id, legacy, created_at FROM player").all();

  assertEquals(result, [{ id: "p1", legacy: 1, created_at: 100 }]);
});

test("a later new registration does not clear the legacy flag", () => {
  const db = new Database(":memory:");
  migrateRegistry((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", legacy: true, at: 100 },
  );
  register(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", at: 200 },
  );

  const result = db.query("SELECT legacy FROM player").all();

  assertEquals(result, [{ legacy: 1 }]);
});
