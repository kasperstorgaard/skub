import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { mergeWeeklyHighscore } from "./weekly-highscore.ts";

test("mergeWeeklyHighscore() ranks players by their stars across days", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 1, pioneer: false },
      },
      {
        playerId: "b",
        name: "Bo",
        level: "hard",
        score: { stars: 2, pioneer: false },
      },
    ],
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 2, pioneer: true },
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
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 1, pioneer: true },
      },
    ],
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 1, pioneer: false },
      },
    ],
  ]);

  assertEquals(result[0].userScore, {
    solve: 2,
    perfect: 0,
    first: 1,
  });
});

test("mergeWeeklyHighscore() names a player by their latest day", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "Old",
        level: "hard",
        score: { stars: 1, pioneer: false },
      },
    ],
    [
      {
        playerId: "a",
        name: "New",
        level: "hard",
        score: { stars: 1, pioneer: false },
      },
    ],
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
        score: { stars: 2, pioneer: false },
      },
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 1, pioneer: false },
      },
    ],
  ]);

  assertEquals(result[0].userScore, {
    solve: 1,
    perfect: 1,
    first: 0,
  });
});

test("mergeWeeklyHighscore() counts the higher level on equal points", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 2, pioneer: false },
      },
      {
        playerId: "a",
        name: "Ann",
        level: "easy",
        score: { stars: 1, pioneer: true },
      },
    ],
  ]);

  assertEquals(result[0].userScore, {
    solve: 1,
    perfect: 1,
    first: 0,
  });
});

test("mergeWeeklyHighscore() keeps a name from a level that doesn't count", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "",
        level: "hard",
        score: { stars: 2, pioneer: false },
      },
      {
        playerId: "a",
        name: "Ann",
        level: "easy",
        score: { stars: 1, pioneer: false },
      },
    ],
  ]);

  assertEquals(result[0].name, "Ann");
});

test("mergeWeeklyHighscore() counts a three-star solve's stars past the first as perfect", () => {
  const result = mergeWeeklyHighscore([
    [
      {
        playerId: "a",
        name: "Ann",
        level: "hard",
        score: { stars: 3, pioneer: true },
      },
    ],
  ]);

  assertEquals(result[0].userScore, { solve: 1, perfect: 2, first: 1 });
});
