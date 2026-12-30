// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  chainDepth,
  dependencyGraph,
  levels,
  mustPrecede,
  longestSpan,
  longestTrip,
  payoffSpans,
  payoffTrips,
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

test("mustPrecede() follows edges through a move in between", () => {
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

  const result = mustPrecede(graph)(1, 3);

  assertEquals(result, true);
});

test("mustPrecede() leaves unlinked moves in either order", () => {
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

  const result = mustPrecede(graph)(0, 1);

  assertEquals(result, false);
});

test("levels() counts setups and not a piece's own moves", () => {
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

  const result = levels(graph);

  assertEquals(result, [0, 0, 0, 1]);
});

test("payoffSpans() counts another piece's move forced in between", () => {
  const graph = {
    nodes: [0, 1, 2],
    edges: [
      { from: 0, to: 1, type: "precedes" as const },
      { from: 0, to: 2, type: "enables" as const, reason: "stopper" as const },
      { from: 1, to: 2, type: "enables" as const, reason: "cleared" as const },
    ],
  };

  const result = payoffSpans(graph);

  assertEquals(result, [2, null, null]);
});

test("payoffSpans() leaves out moves that can wait", () => {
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

  assertEquals(result, [1, null, null, null]);
});

test("payoffSpans() does not count clearing a path as a payoff", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const graph = dependencyGraph(board, [
    [
      { x: 4, y: 0 },
      { x: 4, y: 7 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  const result = payoffSpans(graph);

  assertEquals(result, [null, null]);
});

test("payoffSpans() is null for a move on the way to a stopper", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 7, y: 7 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  const result = payoffSpans(graph);

  assertEquals(result, [null, 1, null]);
});

test("payoffTrips() measures from the first move towards a stopper", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 7, y: 7 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  const result = payoffTrips(graph);

  assertEquals(result, [2, 1, null]);
});

test("longestSpan() takes the largest span on the route", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 7, y: 7 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  const result = longestSpan(graph);

  assertEquals(result, 1);
});

test("longestTrip() takes the largest trip on the route", () => {
  const board = {
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 0, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 0, y: 7 },
      { x: 7, y: 7 },
    ],
    [
      { x: 7, y: 7 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  const result = longestTrip(graph);

  assertEquals(result, 2);
});

test("longestSpan() is zero without a stopper", () => {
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

  const result = longestSpan(graph);

  assertEquals(result, 0);
});

test("longestTrip() is zero without a stopper", () => {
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

  const result = longestTrip(graph);

  assertEquals(result, 0);
});

test("chainDepth() counts a setup that needs a setup", () => {
  const board = {
    pieces: [
      { x: 7, y: 7, type: "blocker" as const },
      { x: 0, y: 0, type: "blocker" as const },
      { x: 6, y: 7, type: "puck" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };
  const graph = dependencyGraph(board, [
    [
      { x: 7, y: 7 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 7 },
      { x: 6, y: 1 },
    ],
  ]);

  const result = chainDepth(graph);

  assertEquals(result, 2);
});

test("chainDepth() is zero when one piece does all the moving", () => {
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

  const result = chainDepth(graph);

  assertEquals(result, 0);
});
