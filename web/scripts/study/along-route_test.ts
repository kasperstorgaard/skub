// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  firstMoveCounts,
  openingMoves,
  routeMeasures,
  stepCounts,
} from "./along-route.ts";

test("counts solutions and routes by moves over the remaining optimum", () => {
  const kept = [
    { length: 3, route: true },
    { length: 4, route: false },
    { length: 4, route: true },
    { length: 6, route: false },
  ];

  const result = stepCounts(kept, 3);

  assertEquals(result, { solutions: [1, 2, 0, 1], routes: [1, 1, 0, 0] });
});

test("richness is the mean over steps of the log of one plus all routes", () => {
  const steps = [
    { solutions: [1, 1, 1, 0], routes: [1, 1, 1, 0] },
    { solutions: [1, 0, 0, 0], routes: [1, 0, 0, 0] },
  ];

  const result = routeMeasures(steps).richness;

  assertEquals(result, (Math.log(4) + Math.log(2)) / 2);
});

test("sameness is variations per route up to one over, averaged by step", () => {
  const steps = [
    { solutions: [3, 3, 9, 9], routes: [1, 1, 1, 1] },
    { solutions: [1, 0, 9, 9], routes: [1, 0, 1, 1] },
  ];

  const result = routeMeasures(steps).sameness;

  assertEquals(result, 1);
});

test("the fewest routes of any step, over all four lengths", () => {
  const steps = [
    { solutions: [2, 1, 0, 1], routes: [2, 1, 0, 1] },
    { solutions: [1, 0, 1, 0], routes: [1, 0, 1, 0] },
  ];

  const result = routeMeasures(steps).minRoutes;

  assertEquals(result, 2);
});

test("longer variations leave out steps with no route two or three over", () => {
  const steps = [
    { solutions: [1, 0, 4, 4], routes: [1, 0, 1, 1] },
    { solutions: [1, 0, 0, 0], routes: [1, 0, 0, 0] },
  ];

  const result = routeMeasures(steps).longerVariations;

  assertEquals(result, 3);
});

test("a move that another must precede, even indirectly, can't open", () => {
  const graph = {
    nodes: [null, null, null, null],
    edges: [
      { from: 0, to: 1, type: "precedes" as const },
      { from: 1, to: 2, type: "enables" as const, reason: "stopper" as const },
    ],
  };
  const moves: [{ x: number; y: number }, { x: number; y: number }][] = [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    [
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ],
    [
      { x: 0, y: 3 },
      { x: 1, y: 3 },
    ],
  ];

  const result = openingMoves(graph, moves);

  assertEquals(result, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 0, y: 3 },
      { x: 1, y: 3 },
    ],
  ]);
});

test("first moves are counted once each, adding up over longer lengths", () => {
  const kept = [
    { length: 3, firstMoves: ["a", "b"] },
    { length: 4, firstMoves: ["b", "c"] },
    { length: 6, firstMoves: ["a", "d"] },
  ];

  const result = firstMoveCounts(kept, 3);

  assertEquals(result, [2, 3, 3, 4]);
});
