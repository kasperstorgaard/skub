import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  listForDevice,
  pickDaySet,
  pickRecommendedSlug,
} from "@/game/recommendation.ts";

test("pickRecommendedSlug() gives the tutorial until it is done", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: false },
    { progress: {}, bests: {}, score: {} },
    { manifest: [{ slug: "tutorial", onboardingLevel: 1 }], entries: [] },
  );

  assertEquals(result, "tutorial");
});

test("pickRecommendedSlug() gives the first onboarding puzzle after the tutorial", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, bests: {}, score: {} },
    {
      manifest: [
        { slug: "tutorial", onboardingLevel: 1 },
        { slug: "lone", onboardingLevel: 3 },
        { slug: "lars", onboardingLevel: 2 },
      ],
      entries: [],
    },
  );

  assertEquals(result, "lars");
});

test("pickRecommendedSlug() gives the next unsolved onboarding puzzle", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: { lars: 6 }, bests: {}, score: {} },
    {
      manifest: [
        { slug: "lars", onboardingLevel: 2 },
        { slug: "lone", onboardingLevel: 3 },
      ],
      entries: [],
    },
  );

  assertEquals(result, "lone");
});

test("pickRecommendedSlug() skips onboarding once another puzzle is solved", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { yesterday: 9 },
      bests: { yesterday: { medium: 9 } },
      score: {},
    },
    {
      manifest: [{ slug: "lars", onboardingLevel: 2 }, { slug: "yesterday" }],
      entries: [
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-week", minMoves: 12, isFuture: false },
      ],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() skips onboarding once another puzzle has a star with no best", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: {},
      bests: {},
      score: { yesterday: { stars: ["solve"], pioneer: false } },
    },
    {
      manifest: [{ slug: "lars", onboardingLevel: 2 }, { slug: "yesterday" }],
      entries: [{ slug: "last-week", minMoves: 12, isFuture: false }],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() gives an unplayed puzzle once onboarding is solved", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { lars: 6, yesterday: 9 },
      bests: { yesterday: { medium: 9 } },
      score: {},
    },
    {
      manifest: [{ slug: "lars", onboardingLevel: 2 }],
      entries: [
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-week", minMoves: 12, isFuture: false },
      ],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() skips a puzzle that isn't released yet", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, bests: {}, score: {} },
    {
      manifest: [],
      entries: [
        { slug: "tomorrow", minMoves: 8, isFuture: true },
        { slug: "yesterday", minMoves: 8, isFuture: false },
      ],
      random: () => 0,
    },
  );

  assertEquals(result, "yesterday");
});

test("pickRecommendedSlug() skips today's daily", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, bests: {}, score: {} },
    {
      manifest: [],
      entries: [
        { slug: "today", minMoves: 8, isFuture: false },
        { slug: "yesterday", minMoves: 8, isFuture: false },
      ],
      dailySlug: "today",
      random: () => 0,
    },
  );

  assertEquals(result, "yesterday");
});

test("pickRecommendedSlug() gives a non-optimal puzzle once all are played", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { yesterday: 8, "last-week": 11 },
      bests: { yesterday: { medium: 8 }, "last-week": { hard: 11 } },
      score: {},
    },
    {
      manifest: [],
      entries: [
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-week", minMoves: 10, isFuture: false },
      ],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() doesn't count a lower level's perfect as perfected", () => {
  // Medium leaves 8 of the 10 moves, so 8 is perfect there and short of hard
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { "last-week": 8 },
      bests: { "last-week": { medium: 8 } },
      score: {},
    },
    {
      manifest: [],
      entries: [{ slug: "last-week", minMoves: 10, isFuture: false }],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() counts a perfect top level behind another result", () => {
  // The result is medium's 8, the hard solve was perfect too
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { "last-week": 8 },
      bests: { "last-week": { medium: 8, hard: 10 } },
      score: {},
    },
    {
      manifest: [],
      entries: [{ slug: "last-week", minMoves: 10, isFuture: false }],
      random: () => 0,
    },
  );

  assertEquals(result, "loke");
});

test("pickRecommendedSlug() gives loke once all but the daily are perfected", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { yesterday: 8, "last-week": 10 },
      bests: { yesterday: { medium: 8 }, "last-week": { hard: 10 } },
      score: {},
    },
    {
      manifest: [],
      entries: [
        { slug: "today", minMoves: 8, isFuture: false },
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-week", minMoves: 10, isFuture: false },
      ],
      dailySlug: "today",
    },
  );

  assertEquals(result, "loke");
});

test("pickRecommendedSlug() picks an unsolved puzzle from the day's set", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { yesterday: 8 },
      bests: { yesterday: { medium: 8 } },
      score: {},
    },
    {
      manifest: [],
      entries: [
        { slug: "last-month", minMoves: 8, isFuture: false },
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-week", minMoves: 8, isFuture: false },
      ],
      daySet: ["yesterday", "last-week"],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() picks outside the day's set once it is solved", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { yesterday: 8 },
      bests: { yesterday: { medium: 8 } },
      score: {},
    },
    {
      manifest: [],
      entries: [
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-month", minMoves: 8, isFuture: false },
      ],
      daySet: ["yesterday"],
      random: () => 0,
    },
  );

  assertEquals(result, "last-month");
});

test("pickRecommendedSlug() skips the current puzzle", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, bests: {}, score: {} },
    {
      manifest: [],
      entries: [
        { slug: "yesterday", minMoves: 8, isFuture: false },
        { slug: "last-week", minMoves: 8, isFuture: false },
      ],
      current: "yesterday",
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() skips the current onboarding puzzle", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, bests: {}, score: {} },
    {
      manifest: [
        { slug: "lars", onboardingLevel: 2 },
        { slug: "lone", onboardingLevel: 3 },
      ],
      entries: [],
      current: "lars",
    },
  );

  assertEquals(result, "lone");
});

test("pickRecommendedSlug() gives loke when only the current puzzle is left", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, bests: {}, score: {} },
    {
      manifest: [],
      entries: [{ slug: "yesterday", minMoves: 8, isFuture: false }],
      current: "yesterday",
    },
  );

  assertEquals(result, "loke");
});

test("pickDaySet() takes ten puzzles besides the daily", () => {
  const result = pickDaySet(
    { progress: {}, score: {} },
    {
      manifest: [
        { slug: "p1", number: 1 },
        { slug: "p2", number: 2 },
        { slug: "p3", number: 3 },
        { slug: "p4", number: 4 },
        { slug: "p5", number: 5 },
        { slug: "p6", number: 6 },
        { slug: "p7", number: 7 },
        { slug: "p8", number: 8 },
        { slug: "p9", number: 9 },
        { slug: "p10", number: 10 },
        { slug: "p11", number: 11 },
        { slug: "p12", number: 12 },
      ],
      today: 12,
      random: () => 0,
    },
  );

  assertEquals(result, [
    "p11",
    "p10",
    "p9",
    "p8",
    "p7",
    "p6",
    "p5",
    "p4",
    "p3",
    "p2",
    "p12",
  ]);
});

test("pickDaySet() puts the unsolved onboarding puzzles first, in order", () => {
  const result = pickDaySet(
    { progress: {}, score: {} },
    {
      manifest: [
        { slug: "today", number: 2 },
        { slug: "yesterday", number: 1 },
        { slug: "lone", onboardingLevel: 3, hidden: true },
        { slug: "lars", onboardingLevel: 2, hidden: true },
        { slug: "tutorial", onboardingLevel: 1, hidden: true },
      ],
      today: 2,
      random: () => 0,
    },
  );

  assertEquals(result, ["lars", "lone", "yesterday", "today"]);
});

test("pickDaySet() leaves out solved puzzles, the daily aside", () => {
  const result = pickDaySet(
    { progress: { lars: 4, yesterday: 8, today: 8 }, score: {} },
    {
      manifest: [
        { slug: "today", number: 3 },
        { slug: "yesterday", number: 2 },
        { slug: "last-week", number: 1 },
        { slug: "lars", onboardingLevel: 2, hidden: true },
      ],
      today: 3,
      random: () => 0,
    },
  );

  assertEquals(result, ["last-week", "today"]);
});

test("pickDaySet() leaves out unreleased and hidden puzzles", () => {
  const result = pickDaySet(
    { progress: {}, score: {} },
    {
      manifest: [
        { slug: "tomorrow", number: 3 },
        { slug: "today", number: 2 },
        { slug: "loke", hidden: true },
        { slug: "yesterday", number: 1 },
      ],
      today: 2,
      random: () => 0,
    },
  );

  assertEquals(result, ["yesterday", "today"]);
});

test("listForDevice() has the newest unsolved puzzle first", () => {
  const { unsolved } = listForDevice(
    { progress: {}, score: {} },
    {
      manifest: [
        { slug: "older", number: 1 },
        { slug: "newer", number: 2 },
      ],
      today: 2,
    },
  );

  assertEquals(unsolved, ["newer", "older"]);
});

test("listForDevice() has the solved puzzles with their stars", () => {
  const { solved } = listForDevice(
    {
      progress: { newer: 7 },
      score: { newer: { stars: ["solve"], pioneer: false } },
    },
    {
      manifest: [
        { slug: "newer", number: 2 },
        { slug: "older", number: 1 },
      ],
      today: 2,
    },
  );

  assertEquals(solved, { newer: { stars: ["solve"], pioneer: false } });
});

test("listForDevice() holds released puzzles only", () => {
  const { unsolved } = listForDevice(
    { progress: {}, score: {} },
    {
      manifest: [
        { slug: "tomorrow", number: 3 },
        { slug: "today", number: 2 },
        { slug: "hidden", number: 1, hidden: true },
      ],
      today: 2,
    },
  );

  assertEquals(unsolved, ["today"]);
});

test("listForDevice() has the onboarding puzzles past the tutorial, in order", () => {
  const { onboarding } = listForDevice(
    { progress: {}, score: {} },
    {
      manifest: [
        { slug: "tutorial", onboardingLevel: 1, hidden: true },
        { slug: "lone", onboardingLevel: 3, hidden: true },
        { slug: "lars", onboardingLevel: 2, hidden: true },
      ],
      today: 2,
    },
  );

  assertEquals(onboarding, ["lars", "lone"]);
});

test("listForDevice() leaves out an onboarding puzzle once solved", () => {
  const result = listForDevice(
    { progress: {}, score: { lone: { stars: ["solve"], pioneer: false } } },
    {
      manifest: [{ slug: "lone", onboardingLevel: 3, hidden: true }],
      today: 2,
    },
  );

  assertEquals(result, { onboarding: [], unsolved: [], solved: {} });
});
