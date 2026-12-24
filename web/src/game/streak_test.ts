import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { computeUserStats } from "@/game/streak.ts";

// Helpers — entries are newest-first (index 0 = today)
function entry(slug: string, minMoves = 3) {
  return { slug, minMoves };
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
    computeUserStats(entries, progress, { c: ["flash"] }).currentStreak,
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

// bestStreak

test("bestStreak — tracks longest consecutive run across full history", () => {
  // Pattern: solved, solved, solved, gap, solved, solved
  const entries = [
    entry("f"),
    entry("e"),
    entry("d"),
    entry("c"),
    entry("b"),
    entry("a"),
  ];
  const progress = { f: 3, e: 3, b: 3, a: 3, d: 3 };

  assertEquals(computeUserStats(entries, progress).bestStreak, 3);
});

test("bestStreak — single solve counts as 1", () => {
  const entries = [entry("c"), entry("b"), entry("a")];
  const progress = { b: 4 };

  assertEquals(computeUserStats(entries, progress).bestStreak, 1);
});

test("bestStreak — current streak can equal best streak", () => {
  const entries = [entry("d"), entry("c"), entry("b"), entry("a")];
  const progress = { d: 3, c: 3, a: 3 };

  // Current streak is 2 (d, c), best is also 2
  const stats = computeUserStats(entries, progress);
  assertEquals(stats.currentStreak, 2);
  assertEquals(stats.bestStreak, 2);
});

// totalSolves

test("totalSolves — counts unique puzzles, not total solutions", () => {
  const entries = [entry("b"), entry("a")];
  // Two solutions for the same puzzle
  const progress = { a: 3 };

  assertEquals(computeUserStats(entries, progress).totalSolves, 1);
});

// optimalSolves

test("optimalSolves — counts puzzles solved in minMoves", () => {
  const entries = [entry("c", 3), entry("b", 4), entry("a", 5)];
  const progress = { c: 3, b: 6, a: 5 };

  assertEquals(computeUserStats(entries, progress).optimalSolves, 2);
});

test("optimalSolves — counts puzzle as optimal if any attempt matches", () => {
  const entries = [entry("a", 3)];
  const progress = { a: 3 };

  assertEquals(computeUserStats(entries, progress).optimalSolves, 1);
});

test("optimalSolves — ignores solutions for puzzles not in entries", () => {
  const entries = [entry("a", 3)];
  const progress = { unknown: 3 };

  assertEquals(computeUserStats(entries, progress).optimalSolves, 0);
});

// Full scenario

test("full scenario — realistic 5-day history with mixed solves", () => {
  // Day 1 (oldest) through 5 (today), entries newest-first
  const entries = [
    entry("day5", 4),
    entry("day4", 3),
    entry("day3", 5),
    entry("day2", 3),
    entry("day1", 6),
  ];

  const progress = { day5: 4, day4: 3, day3: 7, day1: 6 };

  const stats = computeUserStats(entries, progress);

  assertEquals(stats, {
    currentStreak: 3, // day5, day4, day3 — consecutive from today
    bestStreak: 3, // same run
    totalSolves: 4, // 4 unique puzzles
    optimalSolves: 3, // day5, day4, day1
  });
});
