import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  importPlayerNames,
  migrateHighscore,
  projectSolve,
  readPlayer,
  readTop,
  setPlayerName,
  type HighscoreSolve,
  compareScores,
} from "./highscore-store.ts";

test("a projected solve shows up in the ranking", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve", "perfect"] },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result, [
    {
      playerId: "p1",
      name: null,
      userScore: { solve: 1, perfect: 1, first: 0, flash: 0 },
      points: 100,
    },
  ]);
});

test("a redelivered solve changes nothing", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const row: HighscoreSolve = {
    playerId: "p1",
    slug: "a",
    level: "hard",
    stars: ["solve", "perfect"],
  };
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    row,
  );
  const before = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    row,
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result, before);
});

test("a worse solve arriving late doesn't lower a total", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      stars: ["solve", "perfect", "first"],
    },
  );

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve"] },
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result[0].points, 150);
});

test("a total sums the best of each puzzle", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "b", level: "hard", stars: ["solve", "perfect"] },
  );

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      stars: ["solve", "perfect", "first"],
    },
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result[0].points, 250);
});

test("players rank by points, then first, then perfect, then id", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  // 100 points each: solve+perfect, solve+first, and two with the same.
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "a", slug: "x", level: "hard", stars: ["solve", "perfect"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "b", slug: "x", level: "hard", stars: ["solve", "first"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "c", slug: "x", level: "hard", stars: ["solve", "first"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "d",
      slug: "x",
      level: "hard",
      stars: ["solve", "perfect", "first"],
    },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  ).map((row) => row.playerId);

  assertEquals(result, ["d", "c", "b", "a"]);
});

test("a player is read with their total at the level", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "easy", stars: ["solve"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "b", level: "hard", stars: ["solve", "perfect"] },
  );

  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
    "hard",
  )?.points;

  assertEquals(result, 100);
});

test("a first name shows on earlier rows", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve"] },
  );

  setPlayerName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
    "Ann",
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result[0].name, "Ann");
});

test("a name stands once set", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  setPlayerName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
    "Ann",
  );

  setPlayerName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
    "Bea",
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve"] },
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result[0].name, "Ann");
});

test("a full solve replaces a Flash one", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["flash"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve"] },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(
    [result[0].userScore.flash, result[0].userScore.solve, result[0].points],
    [0, 1, 50],
  );
});

test("an empty name is no name", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "hard", stars: ["solve"] },
  );
  setPlayerName(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
    "",
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  );

  assertEquals(result[0].name, null);
});

test("a level ranks only its own solves", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "a", level: "easy", stars: ["solve"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p2", slug: "a", level: "hard", stars: ["solve"] },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "hard",
    10,
  ).map((row) => row.playerId);

  assertEquals(result, ["p2"]);
});

test("an imported name replaces the ranking's", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  importPlayerNames(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [{ id: "p1", name: "Tester" }],
  );
  importPlayerNames(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [{ id: "p1", name: "Ann" }],
  );

  const result = db.query("SELECT name FROM player").all();
  assertEquals(result, [{ name: "Ann" }]);
});

test("a puzzle's stars are the best of its levels", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "ada", level: "easy", stars: ["flash"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "p1", slug: "ada", level: "hard", stars: ["solve"] },
  );

  const result = compareScores(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [{ playerId: "p1", slug: "ada", kinds: ["solve"] }],
  );
  assertEquals(result, { lower: [], higher: [] });
});
