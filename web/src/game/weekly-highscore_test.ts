import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { mergeWeeklyHighscore } from "./weekly-highscore.ts";

test("mergeWeeklyHighscore() ranks players by their stars across days", () => {
  const result = mergeWeeklyHighscore([
    [
      { playerId: "a", name: "Ann", level: "hard", stars: ["solve"] },
      { playerId: "b", name: "Bo", level: "hard", stars: ["solve", "perfect"] },
    ],
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        stars: ["solve", "perfect", "first"],
      },
    ],
  ]);

  assertEquals(
    result.map((entry) => entry.userId),
    ["a", "b"],
  );
});

test("mergeWeeklyHighscore() sums each kind over the days", () => {
  const result = mergeWeeklyHighscore([
    [{ playerId: "a", name: "Ann", level: "hard", stars: ["solve", "first"] }],
    [{ playerId: "a", name: "Ann", level: "hard", stars: ["flash"] }],
  ]);

  assertEquals(result[0].userScore, {
    solve: 1,
    perfect: 0,
    first: 1,
    flash: 1,
  });
});

test("mergeWeeklyHighscore() names a player by their latest day", () => {
  const result = mergeWeeklyHighscore([
    [{ playerId: "a", name: "Old", level: "hard", stars: ["solve"] }],
    [{ playerId: "a", name: "New", level: "hard", stars: ["solve"] }],
  ]);

  assertEquals(result[0].name, "New");
});

test("mergeWeeklyHighscore() is empty for a week without solves", () => {
  const result = mergeWeeklyHighscore([[], []]);

  assertEquals(result, []);
});

test("mergeWeeklyHighscore() counts a puzzle at the level with the most points", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "Ann",
        level: "easy",
        stars: ["solve", "perfect"],
      },
      { playerId: "a", name: "Ann", level: "hard", stars: ["solve"] },
    ],
  ]);

  assertEquals(result[0].userScore, {
    solve: 1,
    perfect: 1,
    first: 0,
    flash: 0,
  });
});

test("mergeWeeklyHighscore() counts the higher level on equal points", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        stars: ["solve", "perfect"],
      },
      { playerId: "a", name: "Ann", level: "easy", stars: ["solve", "first"] },
    ],
  ]);

  assertEquals(result[0].userScore, {
    solve: 1,
    perfect: 1,
    first: 0,
    flash: 0,
  });
});

test("mergeWeeklyHighscore() keeps a name from a level that doesn't count", () => {
  const result = mergeWeeklyHighscore([
    [
      { playerId: "a", name: "", level: "hard", stars: ["solve", "perfect"] },
      { playerId: "a", name: "Ann", level: "easy", stars: ["solve"] },
    ],
  ]);

  assertEquals(result[0].name, "Ann");
});
