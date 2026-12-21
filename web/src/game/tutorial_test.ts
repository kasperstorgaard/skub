import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getTutorialHref,
  getTutorialReplayHref,
  getTutorialStep,
  isTutorialPlaying,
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
