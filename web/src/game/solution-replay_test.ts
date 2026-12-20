import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getReplayLandingHref,
  getReplayMoves,
  getSolutionsBackHref,
} from "./solution-replay.ts";

test("a regular solve replays all its moves", () => {
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
    [
      { x: 0, y: 5 },
      { x: 3, y: 5 },
    ],
  ] satisfies [{ x: number; y: number }, { x: number; y: number }][];

  const result = getReplayMoves({ moves, flash: false }, [moves[0]]);

  assertEquals(result, moves);
});

test("a Flash solve replays the moves after the Flash start", () => {
  const moves = [
    [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ],
    [
      { x: 0, y: 5 },
      { x: 3, y: 5 },
    ],
  ] satisfies [{ x: number; y: number }, { x: number; y: number }][];

  const result = getReplayMoves({ moves, flash: true }, [moves[0]]);

  assertEquals(result, [moves[1]]);
});

test("a regular replay lands on its moves", () => {
  const result = getReplayLandingHref("https://skub.app/p/s1?x=1", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    flash: false,
  });

  assertEquals(result, "https://skub.app/p/s1?moves=A1A6");
});

test("a Flash replay lands on the Flash variant, then its moves", () => {
  const result = getReplayLandingHref("https://skub.app/p/s1", {
    moves: [
      [
        { x: 0, y: 0 },
        { x: 0, y: 5 },
      ],
    ],
    flash: true,
  });

  assertEquals(result, "https://skub.app/p/s1?variant=flash&moves=A1A6");
});

test("the back link goes to the regular tab", () => {
  const result = getSolutionsBackHref("karla", false);

  assertEquals(result, "/puzzles/karla/solutions");
});

test("the back link goes to the Flash tab for a Flash solve", () => {
  const result = getSolutionsBackHref("karla", true);

  assertEquals(result, "/puzzles/karla/solutions?variant=flash");
});
