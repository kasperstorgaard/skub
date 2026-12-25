import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { pickRecommendedSlug } from "@/game/recommendation.ts";

test("pickRecommendedSlug() gives the tutorial until it is done", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: false },
    { progress: {}, levels: {} },
    { manifest: [{ slug: "tutorial", onboardingLevel: 1 }], entries: [] },
  );

  assertEquals(result, "tutorial");
});

test("pickRecommendedSlug() gives the first onboarding puzzle after the tutorial", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: {}, levels: {} },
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
    { progress: { lars: 6 }, levels: {} },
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

test("pickRecommendedSlug() gives an unplayed puzzle once onboarding is solved", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    { progress: { lars: 6, yesterday: 9 }, levels: { yesterday: "medium" } },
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
    { progress: {}, levels: {} },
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
    { progress: {}, levels: {} },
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
      levels: { yesterday: "medium", "last-week": "hard" },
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
    { progress: { "last-week": 8 }, levels: { "last-week": "medium" } },
    {
      manifest: [],
      entries: [{ slug: "last-week", minMoves: 10, isFuture: false }],
      random: () => 0,
    },
  );

  assertEquals(result, "last-week");
});

test("pickRecommendedSlug() gives loke once all but the daily are perfected", () => {
  const result = pickRecommendedSlug(
    { tutorialDone: true },
    {
      progress: { yesterday: 8, "last-week": 10 },
      levels: { yesterday: "medium", "last-week": "hard" },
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
