import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  fromStarCount,
  fromStarFlags,
  toStarCount,
  toStarFlags,
  toStarRank,
} from "./stars.ts";
import type { Score } from "@/game/score.ts";

test("toStarFlags() sets a column per kind", () => {
  const result = toStarFlags({ stars: ["solve"], pioneer: true });

  assertEquals(result, { solve: 1, perfect: 0, first: 1 });
});

test("fromStarFlags() gives the kinds back in display order", () => {
  const result = fromStarFlags({ solve: 1, perfect: 1, first: 1, flash: 0 });

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: true });
});

test("fromStarFlags() reads a stored Flash star as one solve", () => {
  const result = fromStarFlags({ solve: 0, perfect: 0, first: 0, flash: 1 });

  assertEquals(result, { stars: ["solve"], pioneer: false });
});

test("toStarRank() orders the four kind sets, best highest", () => {
  const sets: Score[] = [
    { stars: ["solve"], pioneer: false },
    { stars: ["solve", "perfect"], pioneer: false },
    { stars: ["solve"], pioneer: true },
    { stars: ["solve", "perfect"], pioneer: true },
  ];

  const result = sets.map(toStarRank);

  assertEquals(result, [4, 8, 9, 13]);
});

test("toStarCount() counts the stars of a score", () => {
  const result = toStarCount({ stars: ["solve", "perfect"], pioneer: false });

  assertEquals(result, 2);
});

test("fromStarCount() gives a score its stars and pioneer", () => {
  const result = fromStarCount(2, true);

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: true });
});
