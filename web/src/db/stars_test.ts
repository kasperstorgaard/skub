import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { fromStarFlags, toStarFlags, toStarRank } from "./stars.ts";
import type { ScoreKind } from "@/game/score.ts";

test("toStarFlags() sets a column per kind", () => {
  const result = toStarFlags(["solve", "first"]);

  assertEquals(result, { solve: 1, perfect: 0, first: 1 });
});

test("fromStarFlags() gives the kinds back in display order", () => {
  const result = fromStarFlags({ solve: 1, perfect: 1, first: 1, flash: 0 });

  assertEquals(result, ["solve", "perfect", "first"]);
});

test("fromStarFlags() reads a stored Flash star as one solve", () => {
  const result = fromStarFlags({ solve: 0, perfect: 0, first: 0, flash: 1 });

  assertEquals(result, ["solve"]);
});

test("toStarRank() orders the four kind sets, best highest", () => {
  const sets: ScoreKind[][] = [
    ["solve"],
    ["solve", "perfect"],
    ["solve", "first"],
    ["solve", "perfect", "first"],
  ];

  const result = sets.map(toStarRank);

  assertEquals(result, [4, 8, 9, 13]);
});
