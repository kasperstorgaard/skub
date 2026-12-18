import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getHintView, getNoHintReason, isOffTrack, toHint } from "./hint.ts";
import type { Move } from "./types.ts";

test("getNoHintReason() is undefined when the puck is still on the board", () => {
  const result = getNoHintReason(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [],
  );

  assertEquals(result, undefined);
});

test("getNoHintReason() says no-puck once the puck has dropped into a hole", () => {
  const result = getNoHintReason(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [{ x: 3, y: 0 }],
      portals: [],
    },
    [
      [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
      ],
    ],
  );

  assertEquals(result, "no-puck");
});

test("getNoHintReason() says looped when the last move circles between portals", () => {
  const result = getNoHintReason(
    {
      pieces: [{ x: 3, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [
        { x: 5, y: 0 },
        { x: 1, y: 0 },
      ],
    },
    [
      [
        { x: 3, y: 0 },
        { x: 5, y: 0 },
      ],
    ],
  );

  assertEquals(result, "looped");
});

test("toHint() is undefined without a solution", () => {
  const result = toHint(undefined, 0, 3);

  assertEquals(result, undefined);
});

test("toHint() is undefined for an empty solution", () => {
  const result = toHint([], 0, 3);

  assertEquals(result, undefined);
});

test("toHint() gives the first move and the moves left", () => {
  const move: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];

  const result = toHint([move, move, move], 0, 3);

  assertEquals(result, { move, remaining: 3, offTrack: false });
});

test("isOffTrack() is false at optimal plus two", () => {
  const result = isOffTrack(3, 2, 3);

  assertEquals(result, false);
});

test("isOffTrack() is true past optimal plus two", () => {
  const result = isOffTrack(3, 3, 3);

  assertEquals(result, true);
});

test("getHintView() shows a hint in the URL, even without JS", () => {
  const result = getHintView({
    hasHint: true,
    hydrated: false,
    used: false,
    noHint: undefined,
    failed: false,
  });

  assertEquals(result, "result");
});

test("getHintView() says hints need JS before the page hydrates", () => {
  const result = getHintView({
    hasHint: false,
    hydrated: false,
    used: true,
    noHint: undefined,
    failed: false,
  });

  assertEquals(result, "needs-js");
});

test("getHintView() asks when the hint was not asked for", () => {
  const result = getHintView({
    hasHint: false,
    hydrated: true,
    used: false,
    noHint: undefined,
    failed: false,
  });

  assertEquals(result, "ask");
});

test("getHintView() says none when nothing can be hinted from here", () => {
  const result = getHintView({
    hasHint: false,
    hydrated: true,
    used: true,
    noHint: "looped",
    failed: false,
  });

  assertEquals(result, "none");
});

test("getHintView() says error when the solve failed", () => {
  const result = getHintView({
    hasHint: false,
    hydrated: true,
    used: true,
    noHint: undefined,
    failed: true,
  });

  assertEquals(result, "error");
});

test("getHintView() searches once the hint is asked for", () => {
  const result = getHintView({
    hasHint: false,
    hydrated: true,
    used: true,
    noHint: undefined,
    failed: false,
  });

  assertEquals(result, "searching");
});

test("toHint() is on track at optimal plus two", () => {
  const move: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];

  const result = toHint([move, move], 3, 3);

  assertEquals(result?.offTrack, false);
});

test("toHint() is off track past optimal plus two", () => {
  const move: Move = [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ];

  const result = toHint([move, move, move], 3, 3);

  assertEquals(result?.offTrack, true);
});
