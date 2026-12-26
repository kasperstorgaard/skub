// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { legalMoves, stopEvents } from "./stop-events.ts";

test("stopEvents() reports a slide that ends at the board edge", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = stopEvents(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result[0].stop, { type: "edge" });
});

test("stopEvents() reports a wall over the piece behind it", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
    ],
    walls: [{ x: 4, y: 0, orientation: "vertical" as const }],
    holes: [],
    portals: [],
  };

  const result = stopEvents(board, [
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result[0].stop, { type: "wall" });
});

test("stopEvents() counts the stack of pieces stopping a slide", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
      { x: 5, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = stopEvents(board, [
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result[0].stop, {
    type: "blocker",
    pieceIds: [1, 2],
    pieceTypes: ["blocker", "blocker"],
    stack: 2,
  });
});

test("stopEvents() reports a hole swallowing the piece", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "blocker" as const }],
    walls: [],
    holes: [{ x: 3, y: 0 }],
    portals: [],
  };

  const result = stopEvents(board, [
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result[0].stop, { type: "hole" });
});

test("stopEvents() reports the piece holding a portal exit shut", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 5, y: 5, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [
      { x: 3, y: 0 },
      { x: 5, y: 5 },
    ],
  };

  const result = stopEvents(board, [
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result[0].stop, {
    type: "portal",
    pieceId: 1,
    pieceType: "blocker",
  });
});

test("stopEvents() keeps a piece's id after another falls in a hole", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "blocker" as const },
      { x: 0, y: 4, type: "puck" as const },
    ],
    walls: [],
    holes: [{ x: 3, y: 0 }],
    portals: [],
  };

  const result = stopEvents(board, [
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
    [
      { x: 0, y: 4 },
      { x: 7, y: 4 },
    ],
  ]);

  assertEquals(result[1].pieceId, 1);
});

test("legalMoves() lists only directions the piece can travel", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = legalMoves(board).map((move) => move.direction);

  assertEquals(result, ["right", "down"]);
});
