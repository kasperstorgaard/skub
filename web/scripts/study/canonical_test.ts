// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { countSolutions, isPadded } from "./canonical.ts";

test("isPadded() catches a move of a blocker nothing uses", () => {
  const board = {
    destination: { x: 7, y: 0 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 3, y: 4, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = isPadded(board, [
    [
      { x: 3, y: 4 },
      { x: 0, y: 4 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result, true);
});

test("isPadded() catches a blocker sent out and back", () => {
  const board = {
    destination: { x: 7, y: 0 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 4, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = isPadded(board, [
    [
      { x: 0, y: 4 },
      { x: 7, y: 4 },
    ],
    [
      { x: 7, y: 4 },
      { x: 0, y: 4 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result, true);
});

test("isPadded() keeps a blocker move the puck stops against", () => {
  const board = {
    destination: { x: 3, y: 0 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = isPadded(board, [
    [
      { x: 4, y: 7 },
      { x: 4, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  assertEquals(result, false);
});

test("countSolutions() counts a board with one route as one", () => {
  const board = {
    destination: { x: 7, y: 0 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 1, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = countSolutions(board, 3, {
    distance: () => 0,
    nodes: 10_000,
    cap: 100,
  }).levels.at(-1)!.irreducible;

  assertEquals(result, 1);
});

test("countSolutions() doesn't count a two-move detour as direct", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [{ x: 4, y: 0, orientation: "vertical" as const }],
    holes: [],
    portals: [],
  };

  const result = countSolutions(board, 4, {
    distance: () => 0,
    nodes: 10_000,
    cap: 100,
  }).levels.at(-1)!;

  assertEquals(result.direct < result.irreducible, true);
});
