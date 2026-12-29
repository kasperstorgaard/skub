import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  encodeStatCounts,
  getCountUps,
  getStatCounts,
  parseStatCounts,
} from "@/game/stat-counts.ts";

test("getStatCounts() sums solve, flash and perfect into stars", () => {
  const result = getStatCounts(
    { currentStreak: 3 },
    { solve: 5, flash: 2, perfect: 4, first: 1 },
  );

  assertEquals(result.stars, 11);
});

test("getStatCounts() keeps first out of the stars", () => {
  const result = getStatCounts(
    { currentStreak: 3 },
    { solve: 0, flash: 0, perfect: 0, first: 6 },
  );

  assertEquals(result, { streak: 3, stars: 0, first: 6 });
});

test("encodeStatCounts() keeps the counts in the order shown", () => {
  const result = encodeStatCounts({ streak: 3, stars: 11, first: 1 });

  assertEquals(result, "3.11.1");
});

test("parseStatCounts() reads encoded counts back", () => {
  const result = parseStatCounts("3.11.1");

  assertEquals(result, { streak: 3, stars: 11, first: 1 });
});

test("parseStatCounts() is nothing for another string", () => {
  const result = parseStatCounts("3.7");

  assertEquals(result, undefined);
});

test("parseStatCounts() is nothing for the old four counts", () => {
  const result = parseStatCounts("3.7.4.1");

  assertEquals(result, undefined);
});

test("getCountUps() plays the counts that went up one after the other", () => {
  const result = getCountUps(
    { streak: 3, stars: 13, first: 2 },
    { streak: 3, stars: 11, first: 1 },
  );

  assertEquals(result, {
    stars: { from: 11, delay: 400, duration: 400 },
    first: { from: 1, delay: 1100, duration: 200 },
  });
});

test("getCountUps() leaves a count that went down", () => {
  const result = getCountUps(
    { streak: 0, stars: 11, first: 1 },
    { streak: 3, stars: 11, first: 1 },
  );

  assertEquals(result, {});
});

test("getCountUps() counts many steps faster", () => {
  const result = getCountUps(
    { streak: 0, stars: 80, first: 0 },
    { streak: 0, stars: 2, first: 0 },
  );

  assertEquals(result, { stars: { from: 2, delay: 400, duration: 1200 } });
});
