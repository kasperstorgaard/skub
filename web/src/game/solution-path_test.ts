import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getSolutionSteps, getSolutionStops } from "./solution-path.ts";
import type { Board } from "#/game/types.ts";

const empty: Board = {
  destination: { x: 7, y: 7 },
  pieces: [],
  walls: [],
  holes: [],
  portals: [],
};

test("getSolutionSteps() should tag each move with the piece that made it", () => {
  const board: Board = {
    ...empty,
    pieces: [
      { x: 0, y: 0, type: "puck" },
      { x: 3, y: 7, type: "blocker" },
    ],
  };

  const steps = getSolutionSteps(board, [
    [
      { x: 3, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 0, y: 0 },
      { x: 0, y: 7 },
    ],
  ]);

  assertEquals(
    steps.map((step) => step.piece),
    ["blocker", "puck"],
  );
});

test("getSolutionSteps() should replay earlier moves before resolving the next", () => {
  const board: Board = {
    ...empty,
    pieces: [
      { x: 0, y: 0, type: "puck" },
      { x: 5, y: 3, type: "blocker" },
    ],
  };

  // The blocker drops to the bottom row, then the puck stops against it.
  const steps = getSolutionSteps(board, [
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
  ]);

  assertEquals(steps.length, 3);
  assertEquals(steps[2].segments[0].at(-1), { x: 4, y: 7 });
});

test("getSolutionSteps() should split a teleporting slide into one leg per portal", () => {
  const board: Board = {
    ...empty,
    pieces: [{ x: 0, y: 2, type: "puck" }],
    portals: [
      { x: 3, y: 2 },
      { x: 6, y: 5 },
    ],
  };

  const [step] = getSolutionSteps(board, [
    [
      { x: 0, y: 2 },
      { x: 7, y: 5 },
      { x: 3, y: 2 },
    ],
  ]);

  assertEquals(step.segments.length, 2);
  assertEquals(step.segments[0].at(-1), { x: 3, y: 2 });
  assertEquals(step.segments[1][0], { x: 6, y: 5 });
});

test("getSolutionStops() should number each move at the end of its last leg", () => {
  const stops = getSolutionStops([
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

  assertEquals(stops, [{ x: 7, y: 5, piece: "puck", moves: [1] }]);
});

test("getSolutionStops() should keep one stop for a cell landed on twice", () => {
  const stops = getSolutionStops([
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
    stops.map((stop) => stop.moves),
    [[1, 3], [2]],
  );
});

test("getSolutionStops() should colour a shared stop for the last piece there", () => {
  const [stop] = getSolutionStops([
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

  assertEquals(stop.piece, "puck");
});
