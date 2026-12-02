import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  createSession,
  deleteSession,
  getProfile,
  getSession,
  migratePlayer,
  projectRated,
  projectSolve,
  readProgress,
  setName,
} from "./player-store.ts";

// solve=1, perfect=2, first=4, flash=8 (encodeScoreKinds bits)

test("a redelivered solve projection changes nothing", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const row = {
    id: "s1",
    slug: "a",
    moves: 5,
    flash: false,
    stars: 1,
    at: 1,
  };
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    row,
  );
  const before = db.query("SELECT * FROM solve").all();

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    row,
  );

  assertEquals(db.query("SELECT * FROM solve").all(), before);
});

test("an older solve arriving late doesn't lower the best stars", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      slug: "a",
      moves: 4,
      flash: false,
      stars: 3,
      at: 2,
    },
  );

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      slug: "a",
      moves: 6,
      flash: false,
      stars: 1,
      at: 1,
    },
  );

  const result = readProgress((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  assertEquals(result, {
    progress: { a: 4 },
    score: { a: ["solve", "perfect"] },
    rated: [],
  });
});

test("a name can be set once but not changed", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  setName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "Ann",
  );

  const result = setName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "Bea",
  );

  const name = getProfile((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  })).name;
  assertEquals({ result, name }, { result: false, name: "Ann" });
});

test("a session is found, then gone after delete", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  createSession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "x", sub: "auth0|1", legacy: true, at: 1 },
  );
  const found = getSession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "x",
  );

  deleteSession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "x",
  );

  const gone = getSession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "x",
  );
  assertEquals(
    { found, gone },
    { found: { id: "x", sub: "auth0|1", legacy: true, at: 1 }, gone: null },
  );
});

test("rated puzzles are projected", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fb", playerId: "p1", slug: "b", hasRating: true },
  );
  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fa", playerId: "p1", slug: "a", hasRating: true },
  );
  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fa", playerId: "p1", slug: "a", hasRating: true },
  );

  assertEquals(
    readProgress((sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    })).rated,
    ["a", "b"],
  );
});

test("the cookie rebuild read returns the projected progress", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s1",
      slug: "a",
      moves: 5,
      flash: false,
      stars: 1,
      at: 1,
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s2",
      slug: "a",
      moves: 3,
      flash: true,
      stars: 8,
      at: 2,
    },
  );
  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fa", playerId: "p1", slug: "a", hasRating: true },
  );

  const result = readProgress((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  assertEquals(result, {
    progress: { a: 5 },
    score: { a: ["solve"] },
    rated: ["a"],
  });
});

test("registration is pending until delivered", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const before = db.query("SELECT pending FROM registration").all();

  db.query("UPDATE registration SET pending = 0").run();

  const after = db.query("SELECT pending FROM registration").all();
  assertEquals(
    { before, after },
    {
      before: [{ pending: 1 }],
      after: [{ pending: 0 }],
    },
  );
});
