import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getHintRequestedProperties,
  getPuzzleSolvedProperties,
  getTutorialCompletedProperties,
} from "@/server/solve-event.ts";

test("a hard solve counts every move against the full minimum", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    {
      moves: Array(13).fill("up"),
      level: "hard",
      score: { stars: ["solve"], pioneer: false },
    },
  );
  assertEquals(result.game_moves, 13);
});

test("an easy solve counts the moves after its start", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    {
      moves: Array(9).fill("up"),
      level: "easy",
      score: { stars: [], pioneer: false },
    },
  );
  assertEquals(result.game_moves, 3);
});

test("an easy solve's minimum is the moves left from its start", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    {
      moves: Array(9).fill("up"),
      level: "easy",
      score: { stars: [], pioneer: false },
    },
  );
  assertEquals(result.puzzle_min_moves, 6);
});

test("the properties carry the slug, level and stars", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    {
      moves: Array(12).fill("up"),
      level: "hard",
      score: { stars: ["solve"], pioneer: false },
    },
  );
  assertEquals(
    [result.puzzle_slug, result.level, result.stars],
    ["s", "hard", ["solve"]],
  );
});

test("a hint at an easy level counts the moves after its start", () => {
  const result = getHintRequestedProperties(
    { slug: "s", minMoves: 12 },
    { moves: Array(7).fill("up"), level: "easy" },
  );
  assertEquals(result.game_moves, 1);
});

test("a hint's minimum is the moves left from the level's start", () => {
  const result = getHintRequestedProperties(
    { slug: "s", minMoves: 12 },
    { moves: [], level: "easy" },
  );
  assertEquals(result.puzzle_min_moves, 6);
});

test("the hint properties carry the slug and level", () => {
  const result = getHintRequestedProperties(
    { slug: "s", minMoves: 12 },
    { moves: [], level: "hard" },
  );
  assertEquals([result.puzzle_slug, result.level], ["s", "hard"]);
});

test("a tutorial solve counts its moves", () => {
  const result = getTutorialCompletedProperties(
    { slug: "t", minMoves: 3 },
    { moves: Array(4).fill("up"), level: "easy" },
  );
  assertEquals(result.game_moves, 4);
});

test("a tutorial finished with I'm ready counts no moves", () => {
  const result = getTutorialCompletedProperties(
    { slug: "t", minMoves: 3 },
    null,
  );
  assertEquals(result.game_moves, 0);
});

test("the properties list a pioneer after the stars", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    {
      moves: Array(12).fill("up"),
      level: "hard",
      score: { stars: ["solve", "perfect"], pioneer: true },
    },
  );
  assertEquals(result.stars, ["solve", "perfect", "first"]);
});
