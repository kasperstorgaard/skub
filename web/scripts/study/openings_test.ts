// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { firstChoice, measureOpenings, measureSteps } from "./openings.ts";

test("measureOpenings() takes the share of openings that stay optimal", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureOpenings(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  ]);

  assertEquals(result.share, 0.5);
});

test("measureOpenings() counts puck moves that end closer as naive", () => {
  const board = {
    destination: { x: 7, y: 3 },
    pieces: [
      { x: 3, y: 3, type: "puck" as const },
      { x: 0, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureOpenings(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  ]).naive.map((opening) => opening.direction);

  assertEquals(result, ["right"]);
});

test("measureOpenings() doesn't call a puck into a hole naive", () => {
  const board = {
    destination: { x: 7, y: 0 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [{ x: 5, y: 0 }],
    portals: [],
  };

  const result = measureOpenings(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
    ],
  ]).naive;

  assertEquals(result, []);
});

test("measureOpenings() checks the naive move ending nearest", () => {
  const board = {
    destination: { x: 7, y: 6 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureOpenings(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
    ],
  ]).closestIsOptimal;

  assertEquals(result, false);
});

test("measureSteps() leaves the move straight back out of the choices", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureSteps(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      [
        { x: 7, y: 0 },
        { x: 7, y: 7 },
      ],
    ],
  ])[0][1].choices;

  assertEquals(result, 1);
});

test("measureSteps() counts a move into another solution's next state", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureSteps(board, [
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
    [
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
    ],
  ])[0][0].good;

  assertEquals(result, 2);
});

test("firstChoice() finds the first step at or under one in three", () => {
  const steps = [
    { good: 2, choices: 4 },
    { good: 2, choices: 6 },
    { good: 1, choices: 9 },
  ];

  const result = firstChoice(steps, 3);

  assertEquals(result, 2);
});
