import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import { listPlayers, migrateRegistry, register } from "./registry-store.ts";

test("a registered player is listed", () => {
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

  const result = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { limit: 10 },
  );

  assertEquals(result, [{ playerId: "p1", legacy: false, at: 100, cursor: 1 }]);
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

  const result = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { limit: 10 },
  );

  assertEquals(result, [{ playerId: "p1", legacy: false, at: 100, cursor: 1 }]);
});

test("the list pages in order across a cursor", () => {
  const db = new Database(":memory:");
  migrateRegistry((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  for (const [i, playerId] of ["p1", "p2", "p3"].entries()) {
    register(
      (sql, ...p) => ({
        toArray: () => db.query<never, typeof p>(sql).all(...p),
      }),
      { playerId, at: i },
    );
  }
  const [first] = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { limit: 1 },
  );

  const result = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { after: first.cursor, limit: 10 },
  ).map((player) => player.playerId);

  assertEquals(result, ["p2", "p3"]);
});

test("the legacy flag round-trips", () => {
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

  const [result] = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { limit: 10 },
  );

  assertEquals(result.legacy, true);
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

  const result = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { limit: 10 },
  );

  assertEquals(result, [{ playerId: "p1", legacy: true, at: 100, cursor: 1 }]);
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

  const [result] = listPlayers(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { limit: 10 },
  );

  assertEquals(result.legacy, true);
});
