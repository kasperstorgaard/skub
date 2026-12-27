import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  encodeStatCounts,
  getCountUps,
  getStatCounts,
  parseStatCounts,
} from "@/game/stat-counts.ts";

test("getStatCounts() counts a Flash solve as solved", () => {
  const result = getStatCounts(
    { currentStreak: 3 },
    { solve: 5, flash: 2, perfect: 4, first: 1 },
  );

  assertEquals(result, { streak: 3, solve: 7, perfect: 4, first: 1 });
});

test("encodeStatCounts() keeps the counts in the order shown", () => {
  const result = encodeStatCounts({
    streak: 3,
    solve: 7,
    perfect: 4,
    first: 1,
  });

  assertEquals(result, "3.7.4.1");
});

test("parseStatCounts() reads encoded counts back", () => {
  const result = parseStatCounts("3.7.4.1");

  assertEquals(result, { streak: 3, solve: 7, perfect: 4, first: 1 });
});

test("parseStatCounts() is nothing for another string", () => {
  const result = parseStatCounts("3.7");

  assertEquals(result, undefined);
});

test("getCountUps() plays the counts that went up one after the other", () => {
  const result = getCountUps(
    { streak: 3, solve: 9, perfect: 4, first: 1 },
    { streak: 3, solve: 7, perfect: 3, first: 1 },
  );

  assertEquals(result, {
    solve: { from: 7, delay: 400, duration: 400 },
    perfect: { from: 3, delay: 1100, duration: 200 },
  });
});

test("getCountUps() leaves a count that went down", () => {
  const result = getCountUps(
    { streak: 0, solve: 7, perfect: 4, first: 1 },
    { streak: 3, solve: 7, perfect: 4, first: 1 },
  );

  assertEquals(result, {});
});

test("getCountUps() counts many steps faster", () => {
  const result = getCountUps(
    { streak: 0, solve: 80, perfect: 0, first: 0 },
    { streak: 0, solve: 2, perfect: 0, first: 0 },
  );

  assertEquals(result, { solve: { from: 2, delay: 400, duration: 1200 } });
});
