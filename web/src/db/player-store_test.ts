import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  createSession,
  deleteSession,
  getProfile,
  getSession,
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
      level: "hard",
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
      level: "hard",
      stars: ["solve"],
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
      moveCount: 5,
      flash: false,
      level: "hard",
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
      moveCount: 3,
      flash: true,
      level: null,
      stars: ["flash"],
      at: 2,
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
    progress: { a: 5 },
    score: { a: ["solve"] },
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
