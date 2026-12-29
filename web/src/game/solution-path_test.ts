import { assertEquals } from "@std/assert/equals";
import { test } from "bun:test";

import { getSolutionSteps, getSolutionStops } from "./solution-path.ts";

test("getSolutionSteps() should tag each move with the piece that made it", () => {
  const result = getSolutionSteps(
    {
      destination: { x: 7, y: 7 },
      pieces: [
        { x: 0, y: 0, type: "puck" },
        { x: 3, y: 7, type: "blocker" },
      ],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 3, y: 7 },
        { x: 7, y: 7 },
      ],
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
    ],
  );

  assertEquals(
    result.map((step) => step.piece),
    ["blocker", "puck"],
  );
});

test("getSolutionSteps() should replay earlier moves before resolving the next", () => {
  // The blocker drops to the bottom row, then the puck stops against it
  const result = getSolutionSteps(
    {
      destination: { x: 7, y: 7 },
      pieces: [
        { x: 0, y: 0, type: "puck" },
        { x: 5, y: 3, type: "blocker" },
      ],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 5, y: 3 },
        { x: 5, y: 7 },
      ],
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
      [
        { x: 0, y: 7 },
        { x: 4, y: 7 },
      ],
    ],
  );

  assertEquals(result[2].segments[0].at(-1), { x: 4, y: 7 });
});

test("getSolutionSteps() should split a teleporting slide into one leg per portal", () => {
  const result = getSolutionSteps(
    {
      destination: { x: 7, y: 7 },
      pieces: [{ x: 0, y: 2, type: "puck" }],
      walls: [],
      holes: [],
      portals: [
        { x: 3, y: 2 },
        { x: 6, y: 5 },
      ],
    },
    [
      [
        { x: 0, y: 2 },
        { x: 7, y: 5 },
        { x: 3, y: 2 },
      ],
    ],
  );

  assertEquals(result[0].segments.length, 2);
});

test("getSolutionSteps() should stop at a move that cannot be made", () => {
  const result = getSolutionSteps(
    {
      destination: { x: 7, y: 7 },
      pieces: [{ x: 0, y: 0, type: "puck" }],
      walls: [],
      holes: [],
      portals: [],
    },
    [
      [
        { x: 3, y: 3 },
        { x: 3, y: 7 },
      ],
    ],
  );

  assertEquals(result, []);
});

test("getSolutionStops() should number each move at the end of its last leg", () => {
  const result = getSolutionStops([
    {
      piece: "puck",
      segments: [
        [
          { x: 0, y: 2 },
          { x: 3, y: 2 },
        ],
        [
          { x: 6, y: 5 },
          { x: 7, y: 5 },
        ],
      ],
    },
  ]);

  assertEquals(result, [{ x: 7, y: 5, piece: "puck", moves: [1] }]);
});

test("getSolutionStops() should keep one stop for a cell landed on twice", () => {
  const result = getSolutionStops([
    {
      piece: "puck",
      segments: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    {
      piece: "puck",
      segments: [
        [
          { x: 7, y: 0 },
          { x: 7, y: 7 },
        ],
      ],
    },
    {
      piece: "puck",
      segments: [
        [
          { x: 7, y: 7 },
          { x: 7, y: 0 },
        ],
      ],
    },
  ]);

  assertEquals(
    result.map((stop) => stop.moves),
    [[1, 3], [2]],
  );
});

test("getSolutionStops() should colour a shared stop for the last piece there", () => {
  const result = getSolutionStops([
    {
      piece: "blocker",
      segments: [
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ],
      ],
    },
    {
      piece: "puck",
      segments: [
        [
          { x: 7, y: 7 },
          { x: 7, y: 0 },
        ],
      ],
    },
  ]);

  assertEquals(result[0].piece, "puck");
});

test("getSolutionStops() should skip a step with no legs", () => {
  const result = getSolutionStops([{ piece: "puck", segments: [] }]);

  assertEquals(result, []);
});
