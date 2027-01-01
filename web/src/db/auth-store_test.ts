import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  findLegacySession,
  findSub,
  importDirectory,
  linkLegacySession,
  linkSub,
  migrateAuth,
  unlinkLegacySession,
} from "./auth-store.ts";

test("a sub links and is found", () => {
  const db = new Database(":memory:");
  migrateAuth((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  linkSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|a",
    "p1",
  );

  const result = findSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|a",
  );

  assertEquals(result, "p1");
});

test("the first player stands against a later link", () => {
  const db = new Database(":memory:");
  migrateAuth((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  linkSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|a",
    "p1",
  );
  const result = linkSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|a",
    "p2",
  );

  assertEquals(result, "p1");
});

test("a legacy session links and is found", () => {
  const db = new Database(":memory:");
  migrateAuth((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  linkLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
    "p1",
  );

  const result = findLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
  );

  assertEquals(result, "p1");
});

test("the first legacy session player stands against a later link", () => {
  const db = new Database(":memory:");
  migrateAuth((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  linkLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
    "p1",
  );
  const result = linkLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
    "p2",
  );

  assertEquals(result, "p1");
});

test("a legacy session is gone after unlink", () => {
  const db = new Database(":memory:");
  migrateAuth((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  linkLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
    "p1",
  );
  unlinkLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
  );

  const result = findLegacySession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "s1",
  );

  assertEquals(result, undefined);
});

test("an imported login replaces the one made here", () => {
  const db = new Database(":memory:");
  migrateAuth((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  linkSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|a",
    "new-player",
  );
  importDirectory(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { logins: [{ sub: "auth0|a", playerId: "old-player" }], sessions: [] },
  );

  const result = db.query("SELECT sub, player_id FROM sub").all();
  assertEquals(result, [{ sub: "auth0|a", player_id: "old-player" }]);
});
