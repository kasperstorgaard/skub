import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getFallingPiece,
  getPortalLoop,
  getPortalWarp,
  trackPieces,
} from "./move-animation.ts";

test("trackPieces() should give each piece an id by type and start index", () => {
  const result = trackPieces(
    {
      pieces: [
        { x: 0, y: 0, type: "puck" },
        { x: 4, y: 4, type: "blocker" },
      ],
      walls: [],
      holes: [],
      portals: [],
    },
    [],
  );

  assertEquals(
    result.map((piece) => piece.id),
    ["p_0", "b_1"],
  );
});

test("trackPieces() should move a piece without changing its id", () => {
  const result = trackPieces(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  );

  assertEquals(result, [{ x: 7, y: 0, type: "puck", id: "p_0" }]);
});

test("trackPieces() should keep the ids of the pieces left after a hole takes one", () => {
  const result = trackPieces(
    {
      pieces: [
        { x: 0, y: 0, type: "puck" },
        { x: 4, y: 4, type: "blocker" },
      ],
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

  assertEquals(
    result.map((piece) => piece.id),
    ["b_1"],
  );
});

test("trackPieces() should stop at a move that does not play", () => {
  const result = trackPieces(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
      ],
    ],
  );

  assertEquals(result, [{ x: 0, y: 0, type: "puck", id: "p_0" }]);
});

test("getFallingPiece() should give the piece and the cell it falls into", () => {
  const result = getFallingPiece(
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

  assertEquals(result, {
    type: "puck",
    from: { x: 0, y: 0 },
    to: { x: 3, y: 0 },
  });
});

test("getFallingPiece() should be null for a slide that stops on the board", () => {
  const result = getFallingPiece(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  );

  assertEquals(result, null);
});

test("getFallingPiece() should be null with no moves", () => {
  const result = getFallingPiece(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [],
  );

  assertEquals(result, null);
});

test("getPortalWarp() should give both legs of a slide through a portal", () => {
  const result = getPortalWarp(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [
        { x: 2, y: 0 },
        { x: 5, y: 2 },
      ],
    },
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 2 },
        { x: 2, y: 0 },
      ],
    ],
  );

  assertEquals(result?.legs.length, 2);
});

test("getPortalWarp() should be null for a slide that meets no portal", () => {
  const result = getPortalWarp(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  );

  assertEquals(result, null);
});

test("getPortalWarp() should be null with no moves", () => {
  const result = getPortalWarp(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [],
  );

  assertEquals(result, null);
});

test("getPortalWarp() should be null for a slide caught in a loop", () => {
  const result = getPortalWarp(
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

  assertEquals(result, null);
});

test("getPortalLoop() should give the circuit from the portal it comes out of", () => {
  const result = getPortalLoop(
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

  assertEquals(result?.leg[0], { x: 1, y: 0 });
});

test("getPortalLoop() should be null for a slide that comes to rest", () => {
  const result = getPortalLoop(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  );

  assertEquals(result, null);
});

test("getPortalLoop() should be null with no moves", () => {
  const result = getPortalLoop(
    {
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [],
  );

  assertEquals(result, null);
});
