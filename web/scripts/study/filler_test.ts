// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  boardFiller,
  boardStopFiller,
  fillerMoves,
  fillerRuns,
  stopFillerMoves,
} from "./filler.ts";

test("fillerMoves() marks a slide of two cells as short", () => {
  const board = {
    pieces: [{ x: 3, y: 3, type: "puck" as const }],
    walls: [{ x: 6, y: 3, orientation: "vertical" as const }],
    holes: [],
    portals: [],
  };

  const result = fillerMoves(board, [
    [
      { x: 3, y: 3 },
      { x: 5, y: 3 },
    ],
  ]);

  assertEquals(result[0].filler, ["short"]);
});

test("fillerMoves() marks a piece with one way to go as forced", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 1, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = fillerMoves(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result[0].filler, ["forced"]);
});

test("fillerMoves() doesn't count going back as an option", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = fillerMoves(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
  ]);

  assertEquals(result[1].filler, ["forced"]);
});

test("fillerRuns() counts only the runs at both ends", () => {
  const moves = [
    { filler: ["short" as const] },
    { filler: [] },
    { filler: ["short" as const] },
    { filler: [] },
    { filler: ["forced" as const] },
    { filler: ["short" as const] },
  ];

  const result = fillerRuns(moves);

  assertEquals(result, { head: 1, tail: 2 });
});

test("fillerRuns() counts an all-filler solution once", () => {
  const moves = [
    { filler: ["short" as const] },
    { filler: ["short" as const] },
  ];

  const result = fillerRuns(moves);

  assertEquals(result, { head: 2, tail: 0 });
});

test("boardFiller() takes the optimal solution with the least filler", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 3, y: 3, type: "blocker" as const },
    ],
    walls: [{ x: 5, y: 3, orientation: "vertical" as const }],
    holes: [],
    portals: [],
  };

  const result = boardFiller(board, [
    [
      [
        { x: 3, y: 3 },
        { x: 4, y: 3 },
      ],
    ],
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  ]).filler;

  assertEquals(result, 0);
});

test("stopFillerMoves() marks a move only a wall stopped", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [{ x: 6, y: 0, orientation: "vertical" as const }],
    holes: [],
    portals: [],
  };

  const result = stopFillerMoves(board, [
    [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
    ],
  ]);

  assertEquals(result[0].filler, ["wall"]);
});

test("stopFillerMoves() spares a short move stopped by a piece", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 2, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = stopFillerMoves(board, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
  ]);

  assertEquals(result[0].filler, []);
});

test("stopFillerMoves() spares a move into a hole", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "blocker" as const }],
    walls: [],
    holes: [{ x: 3, y: 0 }],
    portals: [],
  };

  const result = stopFillerMoves(board, [
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result[0].filler, []);
});

test("boardStopFiller() counts filler between the end runs", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 7, y: 0, type: "blocker" as const },
      { x: 3, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = boardStopFiller(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 6, y: 0 },
      ],
      [
        { x: 3, y: 7 },
        { x: 0, y: 7 },
      ],
      [
        { x: 7, y: 0 },
        { x: 7, y: 7 },
      ],
      [
        { x: 0, y: 7 },
        { x: 6, y: 7 },
      ],
    ],
  ]);

  assertEquals(result.middle, 2);
});
