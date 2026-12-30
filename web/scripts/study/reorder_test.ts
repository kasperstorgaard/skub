// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { alwaysBefore, linearExtensions, validOrders } from "./reorder.ts";

test("validOrders() gives both orders of two independent moves", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 2, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = validOrders(
    board,
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      [
        { x: 0, y: 2 },
        { x: 7, y: 2 },
      ],
    ],
    10,
  );

  assertEquals(result.orders, [
    [0, 1],
    [1, 0],
  ]);
});

test("validOrders() keeps a stopper's move ahead of the piece it stops", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = validOrders(
    board,
    [
      [
        { x: 4, y: 7 },
        { x: 4, y: 0 },
      ],
      [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
      ],
    ],
    10,
  );

  assertEquals(result.orders, [[0, 1]]);
});

test("validOrders() rejects a move that another piece would stop", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
      { x: 4, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  // The first blocker leaves and the second takes its cell.
  const result = validOrders(
    board,
    [
      [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
      ],
      [
        { x: 4, y: 0 },
        { x: 7, y: 0 },
      ],
      [
        { x: 4, y: 7 },
        { x: 4, y: 0 },
      ],
    ],
    10,
  );

  assertEquals(result.orders, [[0, 1, 2]]);
});

test("validOrders() holds a move until a hole has cleared its way", () => {
  const board = {
    pieces: [
      { x: 0, y: 2, type: "blocker" as const },
      { x: 0, y: 0, type: "puck" as const },
    ],
    walls: [],
    holes: [{ x: 5, y: 2 }],
    portals: [],
  };

  const result = validOrders(
    board,
    [
      [
        { x: 0, y: 2 },
        { x: 5, y: 2 },
      ],
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
    ],
    10,
  );

  assertEquals(result.orders, [[0, 1]]);
});

test("validOrders() says when there are more orders than the cap", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 2, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = validOrders(
    board,
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      [
        { x: 0, y: 2 },
        { x: 7, y: 2 },
      ],
    ],
    1,
  );

  assertEquals(result, { orders: [[0, 1]], capped: true });
});

test("alwaysBefore() keeps only the pairs every order agrees on", () => {
  const orders = [
    [0, 1, 2],
    [1, 0, 2],
  ];

  const result = alwaysBefore(orders, 3);

  assertEquals(result, [
    [0, 2],
    [1, 2],
  ]);
});

test("linearExtensions() counts the orderings that respect the pairs", () => {
  const pairs: [number, number][] = [
    [0, 2],
    [1, 2],
  ];

  const result = linearExtensions(pairs, 3, 100);

  assertEquals(result, 2);
});

test("linearExtensions() stops counting at the cap", () => {
  const result = linearExtensions([], 4, 5);

  assertEquals(result, 5);
});
