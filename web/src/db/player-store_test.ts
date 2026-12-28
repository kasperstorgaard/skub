import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  createSession,
  deleteSession,
  getProfile,
  getSession,
  importPlayer,
  isProfileWrong,
  isRegistrationPending,
  listSessions,
  migratePlayer,
  projectRated,
  projectSolve,
  readProgress,
  type SolveProjection,
  setName,
} from "./player-store.ts";

test("a redelivered solve projection changes nothing", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const row: SolveProjection = {
    id: "s1",
    slug: "a",
    moveCount: 5,
    flash: false,
    level: "hard",
    stars: ["solve"],
    at: 1,
  };
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    row,
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    row,
  );

  const result = db
    .query<{ count: number }, []>("SELECT COUNT(*) AS count FROM solve")
    .get();
  assertEquals(result, { count: 1 });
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
      moveCount: 4,
      flash: false,
      level: "medium",
      stars: ["solve", "perfect"],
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
      moveCount: 6,
      flash: false,
      level: "medium",
      stars: ["solve"],
      at: 1,
    },
  );

  const result = readProgress((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  })).stars;
  assertEquals(result, [
    { slug: "a", level: "medium", kinds: ["solve", "perfect"] },
  ]);
});

test("a solve projection keeps its level", () => {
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
      moveCount: 6,
      flash: false,
      level: "medium",
      stars: ["solve"],
      at: 1,
    },
  );

  const result = db
    .query<{ level: string }, []>("SELECT level FROM solve")
    .get();
  assertEquals(result, { level: "medium" });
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
    { id: "x", sub: "auth0|1", at: 1 },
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
    { found: { id: "x", sub: "auth0|1", at: 1 }, gone: null },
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
    { id: "fb", slug: "b", hasRating: true },
  );
  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fa", slug: "a", hasRating: true },
  );
  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fa", slug: "a", hasRating: true },
  );

  const result = readProgress((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  assertEquals(result.rated, ["a", "b"]);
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
      moveCount: 9,
      flash: false,
      level: "medium",
      stars: ["solve"],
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
      moveCount: 7,
      flash: false,
      level: "medium",
      stars: ["solve", "perfect"],
      at: 2,
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s3",
      slug: "a",
      moveCount: 3,
      flash: true,
      level: null,
      stars: ["flash"],
      at: 3,
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      id: "s4",
      slug: "a",
      moveCount: 11,
      flash: false,
      level: null,
      stars: ["solve"],
      at: 4,
    },
  );
  projectRated(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "fa", slug: "a", hasRating: true },
  );

  const result = readProgress((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  assertEquals(result, {
    best: [
      { slug: "a", level: null, moves: 11 },
      { slug: "a", level: "medium", moves: 7 },
    ],
    stars: [
      { slug: "a", level: "medium", kinds: ["solve", "perfect"] },
      { slug: "a", level: null, kinds: ["solve"] },
    ],
    flash: ["a"],
    rated: ["a"],
  });
});

test("registration is pending after the first write", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  setName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "Ada",
  );

  const result = isRegistrationPending((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  assertEquals(result, true);
});

test("every session is listed in creation order", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  createSession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "a", sub: "auth0|1", at: 1 },
  );
  createSession(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { id: "b", sub: "auth0|1", at: 2 },
  );

  const result = listSessions((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  assertEquals(
    result.map((s) => s.id),
    ["a", "b"],
  );
});

test("an imported name replaces the one set here", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  setName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "Tester",
  );
  importPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { player: { name: "Ann" }, sessions: [], at: 1 },
  );

  const result = db.query("SELECT name FROM profile").all();
  assertEquals(result, [{ name: "Ann" }]);
});

test("a field the import has nothing for stays", () => {
  const db = new Database(":memory:");
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  importPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { player: { theme: "ink" }, sessions: [], at: 1 },
  );
  importPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { player: { name: "Ann" }, sessions: [], at: 2 },
  );

  const result = db.query("SELECT theme FROM profile").all();
  assertEquals(result, [{ theme: "ink" }]);
});

test("a set field that differs makes the profile wrong", () => {
  const stored = { theme: "ink" };

  const result = isProfileWrong(stored, { theme: "paper" });

  assertEquals(result, true);
});

test("a field the old app has nothing for is not compared", () => {
  const stored = { theme: "ink" };

  const result = isProfileWrong(stored, {});

  assertEquals(result, false);
});
