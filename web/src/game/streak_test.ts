import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { computeUserStats } from "@/game/streak.ts";

// Helpers — entries are newest-first (index 0 = today)
function entry(slug: string) {
  return { slug };
}

// currentStreak

test("currentStreak — consecutive solves from today", () => {
  const entries = [entry("c"), entry("b"), entry("a")];
  const progress = { c: 3, b: 4, a: 5 };

  assertEquals(computeUserStats(entries, progress).currentStreak, 3);
});

test("currentStreak — skips today if unsolved, counts from yesterday", () => {
  const entries = [entry("c"), entry("b"), entry("a")];
  const progress = { b: 4, a: 5 };

  assertEquals(computeUserStats(entries, progress).currentStreak, 2);
});

test("currentStreak — gap in the middle breaks the streak", () => {
  const entries = [entry("d"), entry("c"), entry("b"), entry("a")];
  const progress = { d: 3, b: 4, a: 5 };

  assertEquals(computeUserStats(entries, progress).currentStreak, 1);
});

test("currentStreak — a future puzzle doesn't break the streak", () => {
  const entries = [{ ...entry("d"), isFuture: true }, entry("c"), entry("b")];
  const progress = { c: 3, b: 3 };

  assertEquals(computeUserStats(entries, progress).currentStreak, 2);
});

test("currentStreak — a Flash solve counts toward the streak", () => {
  const entries = [entry("c"), entry("b")];
  const progress = { b: 3 };

  assertEquals(
    computeUserStats(entries, progress, {
      c: { stars: ["solve"], pioneer: false },
    }).currentStreak,
    2,
  );
});

test("currentStreak — no solves returns 0", () => {
  const entries = [entry("b"), entry("a")];

  assertEquals(computeUserStats(entries, {}).currentStreak, 0);
});

test("currentStreak — no entries returns 0", () => {
  assertEquals(computeUserStats([], { a: 3 }).currentStreak, 0);
});

// totalSolves

test("totalSolves — counts unique puzzles, not total solutions", () => {
  const entries = [entry("b"), entry("a")];
  // Two solutions for the same puzzle
  const progress = { a: 3 };

  assertEquals(computeUserStats(entries, progress).totalSolves, 1);
});

// Full scenario

test("full scenario — realistic 5-day history with mixed solves", () => {
  // Day 1 (oldest) through 5 (today), entries newest-first
  const entries = [
    entry("day5"),
    entry("day4"),
    entry("day3"),
    entry("day2"),
    entry("day1"),
  ];

  const progress = { day5: 4, day4: 3, day3: 7, day1: 6 };

  const stats = computeUserStats(entries, progress);

  assertEquals(stats, {
    currentStreak: 3, // day5, day4, day3 — consecutive from today
    totalSolves: 4, // 4 unique puzzles
  });
});
