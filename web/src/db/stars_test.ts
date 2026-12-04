import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { fromStarFlags, toStarFlags, toStarRank } from "./stars.ts";
import type { ScoreKind } from "#/game/score.ts";

test("toStarFlags() sets a column per kind", () => {
  const result = toStarFlags(["solve", "first"]);

  assertEquals(result, { solve: 1, perfect: 0, first: 1, flash: 0 });
});

test("fromStarFlags() gives the kinds back in display order", () => {
  const result = fromStarFlags({ solve: 1, perfect: 1, first: 1, flash: 0 });

  assertEquals(result, ["solve", "perfect", "first"]);
});

test("fromStarFlags() reads Flash alone", () => {
  const result = fromStarFlags({ solve: 0, perfect: 0, first: 0, flash: 1 });

  assertEquals(result, ["flash"]);
});

test("toStarRank() orders the five kind sets, best highest", () => {
  const sets: ScoreKind[][] = [
    ["flash"],
    ["solve"],
    ["solve", "perfect"],
    ["solve", "first"],
    ["solve", "perfect", "first"],
  ];

  const result = sets.map(toStarRank);

  assertEquals(result, [2, 4, 8, 9, 13]);
});
