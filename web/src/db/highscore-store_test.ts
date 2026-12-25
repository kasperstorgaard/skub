import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import {
  type HighscoreSolve,
  migrateHighscore,
  projectSolve,
  readRank,
  readTop,
  setPlayerName,
  unleveledMigration,
} from "./highscore-store.ts";

test("a projected solve shows up in the ranking", () => {
  const db = new Database(":memory:");
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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

test("a viewer's rank counts the players ahead of them", () => {
  const db = new Database(":memory:");
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    {
      playerId: "a",
      slug: "x",
      level: "hard",
      stars: ["solve", "perfect", "first"],
    },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "b", slug: "x", level: "hard", stars: ["solve", "perfect"] },
  );
  projectSolve(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    { playerId: "c", slug: "x", level: "hard", stars: ["solve"] },
  );

  const result = readRank(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "c",
    "hard",
  );

  assertEquals(result?.rank, 3);
});

test("a first name shows on earlier rows", () => {
  const db = new Database(":memory:");
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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
  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "easy" }),
  );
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

test("a best from before levels moves to its stored level", () => {
  const db = new Database(":memory:");
  for (const statement of unleveledMigration) db.run(statement);
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version VALUES (1)");
  db.run("INSERT INTO best VALUES ('p1', 'a', 1, 1, 0, 0, 6)");

  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "medium", flash: "easy" }),
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "medium",
    10,
  ).map((row) => row.points);

  assertEquals(result, [100]);
});

test("a Flash best from before levels moves to its mapped level", () => {
  const db = new Database(":memory:");
  for (const statement of unleveledMigration) db.run(statement);
  db.run("CREATE TABLE schema_version (version INTEGER NOT NULL)");
  db.run("INSERT INTO schema_version VALUES (1)");
  db.run("INSERT INTO best VALUES ('p1', 'a', 0, 0, 0, 1, 1)");

  migrateHighscore(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    () => ({ full: "hard", flash: "medium" }),
  );
  const result = readTop(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    "medium",
    10,
  ).map((row) => row.userScore.flash);

  assertEquals(result, [1]);
});
