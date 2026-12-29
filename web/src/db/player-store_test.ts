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
  migratePlayer,
  playerMigrations,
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
    score: { stars: ["solve"], pioneer: false },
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

test("the cookie rebuild read gives the fewest moves of each set of stars", () => {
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
      score: { stars: ["solve"], pioneer: false },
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
      moveCount: 5,
      flash: false,
      level: "medium",
      score: { stars: ["solve"], pioneer: false },
      at: 2,
    },
  );

  const result = readProgress((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  })).solves;

  assertEquals(result, [
    {
      slug: "a",
      level: "medium",
      moves: 5,
      score: { stars: ["solve"], pioneer: false },
    },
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
      score: { stars: ["solve"], pioneer: false },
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
      score: { stars: ["solve"], pioneer: false },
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
      score: { stars: ["solve", "perfect"], pioneer: false },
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
      score: { stars: ["solve"], pioneer: false },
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
      score: { stars: ["solve"], pioneer: false },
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
    solves: [
      {
        slug: "a",
        level: null,
        moves: 11,
        score: { stars: ["solve"], pioneer: false },
      },
      {
        slug: "a",
        level: "medium",
        moves: 9,
        score: { stars: ["solve"], pioneer: false },
      },
      {
        slug: "a",
        level: "medium",
        moves: 7,
        score: { stars: ["solve", "perfect"], pioneer: false },
      },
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

test("a stored solve and perfect row is backfilled with two stars", () => {
  const db = new Database(":memory:");
  for (const statement of playerMigrations.slice(0, 5).flat())
    db.run(statement);
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (5)");
  db.run(
    `INSERT INTO solve (id, slug, move_count, solve, perfect, first, flash, rank, created_at)
     VALUES ('s1', 'a', 5, 1, 1, 1, 0, 8, 1)`,
  );
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = db
    .query<{ stars: number }, []>("SELECT stars FROM solve")
    .get();
  assertEquals(result, { stars: 2 });
});

test("a stored first row is backfilled as a pioneer", () => {
  const db = new Database(":memory:");
  for (const statement of playerMigrations.slice(0, 5).flat())
    db.run(statement);
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (5)");
  db.run(
    `INSERT INTO solve (id, slug, move_count, solve, perfect, first, flash, rank, created_at)
     VALUES ('s1', 'a', 5, 1, 1, 1, 0, 8, 1)`,
  );
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = db
    .query<{ pioneer: number }, []>("SELECT pioneer FROM solve")
    .get();
  assertEquals(result, { pioneer: 1 });
});

test("a stored Flash row is backfilled with one star", () => {
  const db = new Database(":memory:");
  for (const statement of playerMigrations.slice(0, 5).flat())
    db.run(statement);
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (5)");
  db.run(
    `INSERT INTO solve (id, slug, move_count, solve, perfect, first, flash, rank, created_at)
     VALUES ('s1', 'a', 5, 0, 0, 0, 1, 0, 1)`,
  );
  migratePlayer((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));

  const result = db
    .query<{ stars: number }, []>("SELECT stars FROM solve")
    .get();
  assertEquals(result, { stars: 1 });
});

test("a new solve is stored with its number of stars", () => {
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
      moveCount: 5,
      flash: false,
      level: "hard",
      score: { stars: ["solve", "perfect"], pioneer: true },
      at: 1,
    },
  );

  const result = db
    .query<{ stars: number }, []>("SELECT stars FROM solve")
    .get();
  assertEquals(result, { stars: 2 });
});
