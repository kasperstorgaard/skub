import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { toStarFlags, toStarRank } from "./stars.ts";
import type { Score } from "@/game/score.ts";

test("toStarFlags() sets a column per kind", () => {
  const result = toStarFlags({ stars: ["solve"], pioneer: true });

  assertEquals(result, { solve: 1, perfect: 0, first: 1 });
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
