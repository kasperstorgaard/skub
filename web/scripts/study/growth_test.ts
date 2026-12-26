// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { largestRise, measureGrowth, slider, sustained } from "./growth.ts";

test("slider() holds a piece on the portal when the exit is occupied", () => {
  const slide = slider({
    walls: [],
    holes: [],
    portals: [
      { x: 3, y: 0 },
      { x: 5, y: 5 },
    ],
  });
  const occupied = new Uint8Array(65);
  occupied[45] = 1;

  const result = slide(0, 1, occupied);

  assertEquals(result, 3);
});

test("slider() carries a piece through to the portal exit", () => {
  const slide = slider({
    walls: [],
    holes: [],
    portals: [
      { x: 3, y: 0 },
      { x: 5, y: 5 },
    ],
  });

  const result = slide(0, 1, new Uint8Array(65));

  assertEquals(result, 47);
});

test("measureGrowth() counts walks that never step straight back", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureGrowth(
    board,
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
    100,
  );

  assertEquals(result.positions[0].walks, 2);
});

test("measureGrowth() counts the states that can still make it", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureGrowth(
    board,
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
    100,
  );

  assertEquals(result.positions[0].live, 4);
});

test("measureGrowth() marks a position the cap cut into", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = measureGrowth(
    board,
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
    2,
  );

  assertEquals(result.positions[0].exact, false);
});

test("largestRise() finds the step that opens the board most", () => {
  const positions = [
    { k: 0, walks: 100, live: 1, exact: true },
    { k: 1, walks: 10, live: 1, exact: true },
    { k: 2, walks: 1000, live: 1, exact: true },
  ];

  const result = largestRise(positions, "walks");

  assertEquals(result, { rise: 2, k: 1 });
});

test("sustained() finds the weakest position before the last move", () => {
  const positions = [
    { k: 0, remaining: 3, walks: 1000, live: 1, exact: true },
    { k: 1, remaining: 2, walks: 10, live: 1, exact: true },
    { k: 2, remaining: 1, walks: 1, live: 1, exact: true },
  ];

  const result = sustained(positions, "walks")?.minAt;

  assertEquals(result, 1);
});

test("measureGrowth() knows distances once a hole has taken a piece", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 3, type: "blocker" as const },
    ],
    walls: [],
    holes: [{ x: 3, y: 3 }],
    portals: [],
  };
  const growth = measureGrowth(
    board,
    [
      [
        { x: 0, y: 3 },
        { x: 3, y: 3 },
      ],
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      [
        { x: 7, y: 0 },
        { x: 7, y: 7 },
      ],
    ],
    1000,
  );

  const result = growth.distanceFrom(new Uint8Array([7]));

  assertEquals(result, 1);
});
