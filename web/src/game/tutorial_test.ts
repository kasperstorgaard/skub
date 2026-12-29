import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getOnboardingLabel,
  getTutorialHref,
  getTutorialReplayHref,
  getTutorialStep,
  isTutorialPlaying,
  isTutorialDone,
  isTutorialSolution,
} from "@/game/tutorial.ts";

test("getTutorialStep — a bare visit starts at the welcome", () => {
  const result = getTutorialStep(new URLSearchParams(), {
    solved: false,
    moves: [],
  });

  assertEquals(result, "welcome");
});

test("getTutorialStep — the URL's step is shown", () => {
  const result = getTutorialStep(
    new URLSearchParams({ tutorial_step: "pieces" }),
    { solved: false, moves: [] },
  );

  assertEquals(result, "pieces");
});

test("getTutorialStep — an unknown step falls back to the welcome", () => {
  const result = getTutorialStep(
    new URLSearchParams({ tutorial_step: "nope" }),
    { solved: false, moves: [] },
  );

  assertEquals(result, "welcome");
});

test("getTutorialStep — solving has no dialog", () => {
  const result = getTutorialStep(new URLSearchParams({ mode: "solve" }), {
    solved: false,
    moves: [],
  });

  assertEquals(result, null);
});

test("getTutorialStep — a board played in place has no dialog", () => {
  const result = getTutorialStep(new URLSearchParams(), {
    solved: false,
    moves: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
  });

  assertEquals(result, null);
});

test("getTutorialStep — a solved board shows the solved step over any other", () => {
  const result = getTutorialStep(
    new URLSearchParams({ tutorial_step: "pieces" }),
    { solved: true, moves: [] },
  );

  assertEquals(result, "solved");
});

test("getTutorialHref — solving is the page's solve mode", () => {
  const result = getTutorialHref("solve");

  assertEquals(result, "/puzzles/tutorial?mode=solve");
});

test("getTutorialHref — a step is the page's step param", () => {
  const result = getTutorialHref("welcome");

  assertEquals(result, "/puzzles/tutorial?tutorial_step=welcome");
});

test("getTutorialStep — a picked piece has no dialog", () => {
  const result = getTutorialStep(new URLSearchParams({ active: "E6" }), {
    solved: false,
    moves: [],
  });

  assertEquals(result, null);
});

test("isTutorialPlaying — a bare visit isn't playing", () => {
  const result = isTutorialPlaying(new URLSearchParams(), { moves: [] });

  assertEquals(result, false);
});

test("isTutorialPlaying — a picked piece is playing", () => {
  const result = isTutorialPlaying(new URLSearchParams({ active: "E6" }), {
    moves: [],
  });

  assertEquals(result, true);
});

test("getTutorialStep — a replay shows the replay step even on its solved board", () => {
  const result = getTutorialStep(new URLSearchParams({ mode: "replay" }), {
    solved: true,
    moves: [],
  });

  assertEquals(result, "replay");
});

test("getTutorialReplayHref — carries the moves to replay", () => {
  const result = getTutorialReplayHref([
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
  ]);

  assertEquals(result.startsWith("/puzzles/tutorial?mode=replay&moves="), true);
});

test("isTutorialSolution — the known solution solves the tutorial board", () => {
  const result = isTutorialSolution({
    destination: { x: 2, y: 3 },
    pieces: [
      { x: 0, y: 2, type: "blocker" },
      { x: 7, y: 2, type: "blocker" },
      { x: 1, y: 4, type: "blocker" },
      { x: 5, y: 4, type: "puck" },
      { x: 5, y: 7, type: "blocker" },
    ],
    walls: [
      { x: 1, y: 0, orientation: "vertical" },
      { x: 7, y: 0, orientation: "vertical" },
      { x: 2, y: 1, orientation: "vertical" },
      { x: 6, y: 1, orientation: "vertical" },
      { x: 3, y: 2, orientation: "vertical" },
      { x: 5, y: 2, orientation: "vertical" },
      { x: 2, y: 3, orientation: "vertical" },
      { x: 6, y: 4, orientation: "vertical" },
      { x: 3, y: 5, orientation: "vertical" },
      { x: 5, y: 5, orientation: "vertical" },
      { x: 2, y: 6, orientation: "vertical" },
      { x: 6, y: 6, orientation: "vertical" },
      { x: 1, y: 7, orientation: "vertical" },
      { x: 7, y: 7, orientation: "vertical" },
    ],
    holes: [],
    portals: [],
  });

  assertEquals(result, true);
});

test("isTutorialDone() is true once the tutorial is finished", () => {
  const result = isTutorialDone({ tutorialDone: true }, { score: {} });

  assertEquals(result, true);
});

test("isTutorialDone() is true once any puzzle is solved", () => {
  const result = isTutorialDone(
    {},
    { score: { alba: { stars: ["solve"], pioneer: false } } },
  );

  assertEquals(result, true);
});

test("isTutorialDone() is false for a player with neither", () => {
  const result = isTutorialDone({}, { score: {} });

  assertEquals(result, false);
});

test("getOnboardingLabel — the tutorial teaches the basics", () => {
  const result = getOnboardingLabel(1);

  assertEquals(result, "Learn the basics");
});

test("getOnboardingLabel — the second is a starter", () => {
  const result = getOnboardingLabel(2);

  assertEquals(result, "Starter puzzle");
});

test("getOnboardingLabel — later ones are quick", () => {
  const result = getOnboardingLabel(3);

  assertEquals(result, "Quick puzzle");
});
