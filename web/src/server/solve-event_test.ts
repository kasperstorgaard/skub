import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getPuzzleSolvedProperties } from "@/server/solve-event.ts";

test("a hard solve counts every move against the full minimum", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    { moves: Array(13).fill("up"), level: "hard", stars: ["solve"] },
  );
  assertEquals(result.game_moves, 13);
});

test("an easy solve counts the moves after its start", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    { moves: Array(9).fill("up"), level: "easy", stars: [] },
  );
  assertEquals(result.game_moves, 3);
});

test("an easy solve's minimum is the moves left from its start", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    { moves: Array(9).fill("up"), level: "easy", stars: [] },
  );
  assertEquals(result.puzzle_min_moves, 6);
});

test("the properties carry the slug, level and stars", () => {
  const result = getPuzzleSolvedProperties(
    { slug: "s", minMoves: 12 },
    { moves: Array(12).fill("up"), level: "hard", stars: ["solve"] },
  );
  assertEquals(
    [result.puzzle_slug, result.level, result.stars],
    ["s", "hard", ["solve"]],
  );
});
