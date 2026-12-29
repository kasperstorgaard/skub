import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  highscoreMigrations,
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
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    10,
  );

  assertEquals(result, [
    {
      playerId: "p1",
      name: null,
      userScore: { solve: 1, perfect: 1, first: 0 },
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
    score: { stars: 2, pioneer: false },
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
      score: { stars: 2, pioneer: true },
    },
  );

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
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
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "b",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );

  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 2, pioneer: true },
    },
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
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
    {
      playerId: "a",
      slug: "x",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "b",
      slug: "x",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "c",
      slug: "x",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "d",
      slug: "x",
      level: "hard",
      score: { stars: 2, pioneer: true },
    },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    10,
  ).map((row) => row.playerId);

  assertEquals(result, ["d", "c", "b", "a"]);
});

test("a player is read with their total across levels", () => {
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
      level: "easy",
      score: { stars: 1, pioneer: false },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "b",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );

  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  )?.points;

  assertEquals(result, 150);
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
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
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
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    10,
  );

  assertEquals(result[0].name, "Ann");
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
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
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
    10,
  );

  assertEquals(result[0].name, null);
});

test("a puzzle counts once, at the level with the most points", () => {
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
      level: "easy",
      score: { stars: 2, pioneer: false },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "a",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
  );

  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    10,
  ).map((row) => row.points);

  assertEquals(result, [100]);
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
    {
      playerId: "p1",
      slug: "ada",
      level: "easy",
      score: { stars: 1, pioneer: false },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "ada",
      level: "hard",
      score: { stars: 1, pioneer: false },
    },
  );

  const result = compareScores(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        playerId: "p1",
        slug: "ada",
        score: { stars: 1, pioneer: false },
      },
    ],
  );
  assertEquals(result, { lower: [], higher: [] });
});

test("level bests from before one list are totalled, the higher level on a tie", () => {
  const db = new Database(":memory:");
  // The store as it was: the first two migrations, at version 2.
  highscoreMigrations
    .slice(0, 2)
    .flat()
    .forEach((statement) => db.run(statement));
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version (version) VALUES (2)");
  db.run(
    `INSERT INTO level_best
       (player_id, level, slug, solve, perfect, first, flash, rank)
     VALUES
       ('p1', 'easy', 'a', 1, 0, 1, 0, 9),
       ('p1', 'hard', 'a', 1, 1, 0, 0, 8),
       ('p1', 'medium', 'b', 1, 0, 0, 0, 4)`,
  );

  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  )?.userScore;

  assertEquals(result, { solve: 2, perfect: 1, first: 0 });
});

test("a pioneer solve then a better solve keeps both", () => {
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
      slug: "ada",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "ada",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );

  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  )?.points;

  assertEquals(result, 150);
});

test("a better solve then a pioneer solve keeps both", () => {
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
      slug: "ada",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "ada",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );

  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  )?.userScore;

  assertEquals(result, { solve: 1, perfect: 1, first: 1 });
});

test("a single imported-style solve passes the import's score check", () => {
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
      slug: "ada",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );

  const result = compareScores(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        playerId: "p1",
        slug: "ada",
        score: { stars: 1, pioneer: true },
      },
    ],
  );

  assertEquals(result, { lower: [], higher: [] });
});

test("a row stored before pioneer was kept takes a later pioneer", () => {
  const db = new Database(":memory:");
  migrateHighscore((sql, ...p) => ({
    toArray: () => db.query<never, typeof p>(sql).all(...p),
  }));
  db.run(
    `INSERT INTO level_best
       (player_id, level, slug, solve, perfect, first, stars, rank)
     VALUES ('p1', 'hard', 'ada', 1, 1, 0, 2, 8)`,
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "ada",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );

  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  )?.points;

  assertEquals(result, 150);
});

test("imported pioneer and perfect solves pass the check against the merged expectation", () => {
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
      slug: "ada",
      level: "hard",
      score: { stars: 1, pioneer: true },
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "p1",
      slug: "ada",
      level: "hard",
      score: { stars: 2, pioneer: false },
    },
  );
  const result = compareScores(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      {
        playerId: "p1",
        slug: "ada",
        score: { stars: 2, pioneer: true },
      },
    ],
  );

  assertEquals(result, { lower: [], higher: [] });
});

test("after the rank migration a tie on points lists the pioneer first, then the higher id", () => {
  const db = new Database(":memory:");
  for (const migration of highscoreMigrations.slice(0, 3)) {
    for (const statement of migration) db.run(statement);
  }
  // All on 200 points: a pioneer with 3 stars, then 4 stars twice.
  for (const [id, solve, perfect, first] of [
    ["a", 2, 1, 1],
    ["b", 3, 1, 0],
    ["c", 2, 2, 0],
  ] as const) {
    db.query(
      "INSERT INTO player (id, solve, perfect, first, flash, points) VALUES (?, ?, ?, ?, 0, 200)",
    ).run(id, solve, perfect, first);
  }

  for (const statement of highscoreMigrations[3]) db.run(statement);
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    10,
  ).map((row) => row.playerId);

  assertEquals(result, ["a", "c", "b"]);
});

test("the stars migration counts an old flash solve and a perfect as stars", () => {
  const db = new Database(":memory:");
  for (const migration of highscoreMigrations.slice(0, 4)) {
    for (const statement of migration) db.run(statement);
  }
  db.run(
    `INSERT INTO level_best (player_id, level, slug, solve, perfect, first, flash, rank)
     VALUES ('p1', 'easy', 'a', 0, 0, 0, 1, 4), ('p1', 'hard', 'b', 1, 1, 1, 0, 8)`,
  );
  for (const statement of highscoreMigrations[4]) db.run(statement);

  const result = db
    .query("SELECT slug, stars, pioneer FROM level_best ORDER BY slug")
    .all();

  assertEquals(result, [
    { slug: "a", stars: 1, pioneer: 0 },
    { slug: "b", stars: 2, pioneer: 1 },
  ]);
});

test("the stars migration recomputes a player's totals from the stars", () => {
  const db = new Database(":memory:");
  for (const migration of highscoreMigrations.slice(0, 4)) {
    for (const statement of migration) db.run(statement);
  }
  db.run(
    `INSERT INTO level_best (player_id, level, slug, solve, perfect, first, flash, rank)
     VALUES ('p1', 'easy', 'a', 0, 0, 0, 1, 4), ('p1', 'hard', 'b', 1, 1, 1, 0, 8)`,
  );
  for (const statement of highscoreMigrations[4]) db.run(statement);

  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  );

  assertEquals(result, {
    playerId: "p1",
    name: null,
    userScore: { solve: 2, perfect: 1, first: 1 },
    points: 200,
  });
});

test("a new best is stored with its stars", () => {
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
      score: { stars: 2, pioneer: true },
    },
  );

  const result = db.query("SELECT stars, pioneer FROM level_best").all();

  assertEquals(result, [{ stars: 2, pioneer: 1 }]);
});

test("the flash migration removes a flash-only best and keeps an ordinary one", () => {
  const db = new Database(":memory:");
  for (const migration of highscoreMigrations.slice(0, 5)) {
    for (const statement of migration) db.run(statement);
  }
  db.run(
    `INSERT INTO level_best
       (player_id, level, slug, solve, perfect, first, flash, stars, pioneer, rank)
     VALUES
       ('p1', 'easy', 'a', 0, 0, 0, 1, 1, 0, 4),
       ('p1', 'hard', 'b', 1, 0, 0, 0, 1, 0, 4)`,
  );
  db.run(
    "INSERT INTO player (id, solve, flash, points) VALUES ('p1', 2, 1, 100)",
  );

  for (const statement of highscoreMigrations[5]) db.run(statement);
  const result = readPlayer(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "p1",
  )?.points;

  assertEquals(result, 50);
});
