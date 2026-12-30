// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  chainDepth,
  dependencyGraph,
  levels,
  payoffSpans,
} from "./dependency.ts";

test("dependencyGraph() links a piece's move to its previous one", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
  ]).edges;

  assertEquals(result, [
    { from: 0, to: 1, type: "enables", reason: "same-piece" },
  ]);
});

test("dependencyGraph() reports a move that puts a stopper in place", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 4, y: 7 },
      { x: 4, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]).edges;

  assertEquals(result, [
    { from: 0, to: 1, type: "enables", reason: "stopper" },
  ]);
});

test("dependencyGraph() credits an earlier move of a piece that cleared the path", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 3, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 3, y: 0 },
      { x: 3, y: 7 },
    ],
    [
      { x: 3, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]).edges.find((edge) => edge.from === 0 && edge.to === 2);

  assertEquals(result, { from: 0, to: 2, type: "enables", reason: "cleared" });
});

test("dependencyGraph() reports a move that clears the path", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 4, y: 0 },
      { x: 4, y: 7 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]).edges;

  assertEquals(result, [
    { from: 0, to: 1, type: "enables", reason: "cleared" },
  ]);
});

test("dependencyGraph() sees a path cleared by dropping into a hole", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [{ x: 4, y: 3 }],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 4, y: 0 },
      { x: 4, y: 3 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]).edges;

  assertEquals(result, [
    { from: 0, to: 1, type: "enables", reason: "cleared" },
  ]);
});

test("dependencyGraph() orders a move before one that would block it", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 4, y: 7 },
      { x: 4, y: 0 },
    ],
  ]).edges;

  assertEquals(result, [{ from: 0, to: 1, type: "precedes" }]);
});

test("dependencyGraph() leaves moves that never touch unlinked", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
  ]).edges;

  assertEquals(result, []);
});

test("dependencyGraph() credits the piece now on a vacated cell, not the one that left", () => {
  const board = {
    pieces: [
      { x: 4, y: 0, type: "blocker" as const },
      { x: 4, y: 7, type: "blocker" as const },
      { x: 0, y: 0, type: "puck" as const },
    ],
    walls: [{ x: 4, y: 1, orientation: "horizontal" as const }],
    holes: [],
    portals: [],
  };

  const result = dependencyGraph(board, [
    [
      { x: 4, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 4, y: 7 },
      { x: 4, y: 1 },
    ],
    [
      { x: 0, y: 0 },
      { x: 0, y: 7 },
    ],
  ]).edges;

  assertEquals(result, []);
});

test("levels() puts a move one above what enables it", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 4, y: 7 },
      { x: 4, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
    ],
  ]);

  const result = levels(graph);

  assertEquals(result, [0, 1]);
});

test("payoffSpans() counts levels until a setup is used", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 3, y: 4, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 3, y: 4 },
      { x: 3, y: 7 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
    [
      { x: 7, y: 7 },
      { x: 4, y: 7 },
    ],
  ]);

  const result = payoffSpans(graph);

  assertEquals(result, [2, 1, 1, null]);
});

test("payoffSpans() is null for a move nothing builds on", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  const result = payoffSpans(graph);

  assertEquals(result, [null]);
});

test("chainDepth() counts a piece's own moves with samePiece", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
  ]);

  const result = chainDepth(graph, { samePiece: true });

  assertEquals(result, 2);
});

test("chainDepth() ignores a piece's own moves without samePiece", () => {
  const board = {
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
  ]);

  const result = chainDepth(graph, { samePiece: false });

  assertEquals(result, 1);
});
