import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getHintView,
  getNoHintReason,
  getStartHint,
  isNoHintError,
  isOffTrack,
  toHint,
} from "./hint.ts";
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

test("getHintView() shows a hint that is in the URL", () => {
  const result = getHintView({
    hasHint: true,
    noHint: undefined,
    failed: false,
  });

  assertEquals(result, "result");
});

test("getHintView() says none when nothing can be hinted", () => {
  const result = getHintView({
    hasHint: false,
    noHint: "looped",
    failed: false,
  });

  assertEquals(result, "none");
});

test("getHintView() says error when the solve failed", () => {
  const result = getHintView({
    hasHint: false,
    noHint: undefined,
    failed: true,
  });

  assertEquals(result, "error");
});

test("getHintView() searches otherwise", () => {
  const result = getHintView({
    hasHint: false,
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

test("isNoHintError() counts running out of budget as no hint", () => {
  const result = isNoHintError("budget");

  assertEquals(result, true);
});

test("isNoHintError() counts an unsolvable board as no hint", () => {
  const result = isNoHintError("unsolvable");

  assertEquals(result, true);
});

test("isNoHintError() counts a refused board as a fault", () => {
  const result = isNoHintError("invalid");

  assertEquals(result, false);
});

test("isNoHintError() counts a crash as a fault", () => {
  const result = isNoHintError("failed");

  assertEquals(result, false);
});

test("getStartHint() gives the start's first move on the untouched board", () => {
  const result = getStartHint(
    {
      minMoves: 9,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    { moves: [], flash: false, level: null },
  );

  assertEquals(result, {
    move: [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    left: 9,
  });
});

test("getStartHint() carries on from a level's start into the longer one", () => {
  const result = getStartHint(
    {
      minMoves: 9,
      mediumStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
        [
          { x: 7, y: 0 },
          { x: 7, y: 7 },
        ],
      ],
    },
    { moves: [], flash: false, level: "medium" },
  );

  assertEquals(result, {
    move: [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
    left: 8,
  });
});

test("getStartHint() is undefined once play leaves the start", () => {
  const result = getStartHint(
    {
      minMoves: 9,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
        [
          { x: 7, y: 0 },
          { x: 7, y: 7 },
        ],
      ],
    },
    {
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 7 },
        ],
      ],
      flash: false,
      level: null,
    },
  );

  assertEquals(result, undefined);
});

test("getStartHint() is undefined past the end of the start", () => {
  const result = getStartHint(
    {
      minMoves: 9,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    { moves: [], flash: false, level: "easy" },
  );

  assertEquals(result, undefined);
});

test("getStartHint() leaves Flash to the search", () => {
  const result = getStartHint(
    {
      minMoves: 9,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    { moves: [], flash: true, level: null },
  );

  assertEquals(result, undefined);
});

test("getStartHint() follows a move played past the level's own start", () => {
  const result = getStartHint(
    {
      minMoves: 9,
      mediumStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
        [
          { x: 7, y: 0 },
          { x: 7, y: 7 },
        ],
        [
          { x: 7, y: 7 },
          { x: 0, y: 7 },
        ],
      ],
    },
    {
      moves: [
        [
          { x: 7, y: 0 },
          { x: 7, y: 7 },
        ],
      ],
      flash: false,
      level: "medium",
    },
  );

  assertEquals(result, {
    move: [
      { x: 7, y: 7 },
      { x: 0, y: 7 },
    ],
    left: 7,
  });
});
