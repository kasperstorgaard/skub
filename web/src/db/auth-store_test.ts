import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  findLegacySession,
  findSub,
  linkLegacySession,
  linkSub,
  migrateAuth,
  subsOf,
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

test("subsOf lists a player's subs", () => {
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
  linkSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|b",
    "p1",
  );
  linkSub(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "auth0|c",
    "p2",
  );

  const result = subsOf(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  );

  assertEquals(result, ["auth0|a", "auth0|b"]);
});
