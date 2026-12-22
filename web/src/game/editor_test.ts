import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  cycleCell,
  cycleWall,
  setCellContent,
  setDestination,
  toggleCorner,
  toggleWall,
} from "./editor.ts";
import type { Board, Wall } from "./types.ts";

test("toggleWall - puts a wall on a bare cell", () => {
  const result = toggleWall({ walls: [] }, { x: 2, y: 3 }, "horizontal");

  assertEquals(result.walls, [{ x: 2, y: 3, orientation: "horizontal" }]);
});

test("toggleWall - takes away only the side toggled", () => {
  const walls: Wall[] = [
    { x: 2, y: 3, orientation: "horizontal" },
    { x: 2, y: 3, orientation: "vertical" },
  ];

  const result = toggleWall({ walls }, { x: 2, y: 3 }, "horizontal");

  assertEquals(result.walls, [{ x: 2, y: 3, orientation: "vertical" }]);
});

test("toggleCorner - puts both sides on a bare cell", () => {
  const result = toggleCorner({ walls: [] }, { x: 1, y: 1 });

  assertEquals(result.walls, [
    { x: 1, y: 1, orientation: "horizontal" },
    { x: 1, y: 1, orientation: "vertical" },
  ]);
});

test("toggleCorner - clears a cell that has both sides", () => {
  const walls: Wall[] = [
    { x: 1, y: 1, orientation: "horizontal" },
    { x: 1, y: 1, orientation: "vertical" },
  ];

  const result = toggleCorner({ walls }, { x: 1, y: 1 });

  assertEquals(result.walls, []);
});

test("cycleWall - goes from none to horizontal", () => {
  const result = cycleWall({ walls: [] }, { x: 4, y: 4 });

  assertEquals(result.walls, [{ x: 4, y: 4, orientation: "horizontal" }]);
});

test("cycleWall - goes from horizontal to vertical", () => {
  const walls: Wall[] = [{ x: 4, y: 4, orientation: "horizontal" }] as const;

  const result = cycleWall({ walls }, { x: 4, y: 4 });

  assertEquals(result.walls, [{ x: 4, y: 4, orientation: "vertical" }]);
});

test("cycleWall - goes from vertical to none", () => {
  const walls: Wall[] = [{ x: 4, y: 4, orientation: "vertical" }] as const;

  const result = cycleWall({ walls }, { x: 4, y: 4 });

  assertEquals(result.walls, []);
});

test("setCellContent - puts a blocker in the cell", () => {
  const board: Board = {
    destination: undefined,
    pieces: [],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = setCellContent(board, { x: 1, y: 2 }, "blocker");

  assertEquals(result.pieces, [{ x: 1, y: 2, type: "blocker" }]);
});

test("setCellContent - moves the puck rather than adding a second", () => {
  const board: Board = {
    destination: undefined,
    pieces: [{ x: 0, y: 0, type: "puck" }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = setCellContent(board, { x: 5, y: 5 }, "puck");

  assertEquals(result.pieces, [{ x: 5, y: 5, type: "puck" }]);
});

test("setCellContent - clears a cell that already holds the content", () => {
  const board: Board = {
    destination: undefined,
    pieces: [{ x: 1, y: 2, type: "blocker" }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = setCellContent(board, { x: 1, y: 2 }, "blocker");

  assertEquals(result.pieces, []);
});

test("setCellContent - puts a hole in the cell", () => {
  const board: Board = {
    destination: undefined,
    pieces: [],
    walls: [],
    holes: [{ x: 0, y: 0 }],
    portals: [],
  };

  const result = setCellContent(board, { x: 3, y: 3 }, "hole");

  assertEquals(result.holes, [
    { x: 0, y: 0 },
    { x: 3, y: 3 },
  ]);
});

test("setCellContent - retires the oldest portal when a third goes in", () => {
  const board: Board = {
    destination: undefined,
    pieces: [],
    walls: [],
    holes: [],
    portals: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
  };

  const result = setCellContent(board, { x: 2, y: 2 }, "portal");

  assertEquals(result.portals, [
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ]);
});

test("setCellContent - takes the destination with a hazard on its cell", () => {
  const board: Board = {
    destination: { x: 3, y: 3 },
    pieces: [],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = setCellContent(board, { x: 3, y: 3 }, "hole");

  assertEquals(result.destination, undefined);
});

test("cycleCell - puts a blocker in an empty cell", () => {
  const board: Board = {
    destination: undefined,
    pieces: [],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = cycleCell(board, { x: 0, y: 0 });

  assertEquals(result.pieces, [{ x: 0, y: 0, type: "blocker" }]);
});

test("cycleCell - empties a cell that holds the last content", () => {
  const board: Board = {
    destination: undefined,
    pieces: [],
    walls: [],
    holes: [],
    portals: [{ x: 0, y: 0 }],
  };

  const result = cycleCell(board, { x: 0, y: 0 });

  assertEquals(result.portals, []);
});

test("setDestination - sets it and clears a hole under it", () => {
  const board: Board = {
    destination: undefined,
    pieces: [],
    walls: [],
    holes: [{ x: 6, y: 6 }],
    portals: [{ x: 6, y: 6 }],
  };

  const result = setDestination(board, { x: 6, y: 6 });

  assertEquals(
    {
      destination: result.destination,
      holes: result.holes,
      portals: result.portals,
    },
    { destination: { x: 6, y: 6 }, holes: [], portals: [] },
  );
});
