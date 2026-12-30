// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { ruleScore } from "./rule-score.ts";

test("ruleScore() takes half a point for a blocker only moved out of the way", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 4, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 4, y: 0 },
      { x: 4, y: 7 },
    ],
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result.rules["only-clears"], { hits: 1, points: -0.5 });
});

test("ruleScore() leaves a blocker that moves once to become a stopper", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 7, y: 3, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 7, y: 3 },
      { x: 7, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  assertEquals(result.rules["only-clears"], { hits: 0, points: 0 });
});

test("ruleScore() adds a point for a blocker stopped by the puck", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 7, y: 0, type: "puck" as const },
      { x: 0, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  assertEquals(result.rules["bounce-off-puck"], { hits: 1, points: 1 });
});

test("ruleScore() adds half a point for going through a portal", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [
      { x: 3, y: 0 },
      { x: 3, y: 5 },
    ],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 5 },
    ],
  ]);

  assertEquals(result.rules["portal"], { hits: 1, points: 0.5 });
});

test("ruleScore() takes a point for three puck moves inside 3x3", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [
      { x: 3, y: 0, orientation: "vertical" as const },
      { x: 2, y: 3, orientation: "horizontal" as const },
      { x: 1, y: 2, orientation: "vertical" as const },
    ],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ],
    [
      { x: 2, y: 0 },
      { x: 2, y: 2 },
    ],
    [
      { x: 2, y: 2 },
      { x: 1, y: 2 },
    ],
  ]);

  assertEquals(result.rules["puck-3x3"], { hits: 1, points: -1 });
});

test("ruleScore() takes half a point for two puck moves inside 2x2", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [
      { x: 2, y: 0, orientation: "vertical" as const },
      { x: 1, y: 2, orientation: "horizontal" as const },
    ],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ],
  ]);

  assertEquals(result.rules["puck-2x2"], { hits: 1, points: -0.5 });
});

test("ruleScore() leaves 2x2 alone when 3x3 already fired", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [
      { x: 2, y: 0, orientation: "vertical" as const },
      { x: 1, y: 2, orientation: "horizontal" as const },
    ],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ],
    [
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
  ]);

  assertEquals(result.rules["puck-2x2"], { hits: 0, points: 0 });
});

test("ruleScore() takes half a point when most blockers sit unused", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 3, y: 3, type: "blocker" as const },
      { x: 5, y: 5, type: "blocker" as const },
      { x: 2, y: 6, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result.rules["few-bouncers"], { hits: 1, points: -0.5 });
});

test("ruleScore() adds half a point for two blockers used", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 7, y: 0, type: "blocker" as const },
      { x: 6, y: 7, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 6, y: 6 },
    ],
  ]);

  assertEquals(result.rules["two-bouncers"], { hits: 1, points: 0.5 });
});

test("ruleScore() adds a point from three blockers used", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 7, y: 0, type: "blocker" as const },
      { x: 6, y: 7, type: "blocker" as const },
      { x: 0, y: 6, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 6, y: 6 },
    ],
    [
      { x: 6, y: 6 },
      { x: 1, y: 6 },
    ],
  ]);

  assertEquals(result.rules["three-bouncers"], { hits: 1, points: 1 });
});

test("ruleScore() leaves two blockers alone when three are used", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 7, y: 0, type: "blocker" as const },
      { x: 6, y: 7, type: "blocker" as const },
      { x: 0, y: 6, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 6, y: 6 },
    ],
    [
      { x: 6, y: 6 },
      { x: 1, y: 6 },
    ],
  ]);

  assertEquals(result.rules["two-bouncers"], { hits: 0, points: 0 });
});

test("ruleScore() takes half a point from six blockers on the board", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 7, y: 0, type: "blocker" as const },
      { x: 6, y: 7, type: "blocker" as const },
      { x: 0, y: 6, type: "blocker" as const },
      { x: 3, y: 3, type: "blocker" as const },
      { x: 4, y: 4, type: "blocker" as const },
      { x: 2, y: 5, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
  ]);

  assertEquals(result.rules["six-bouncers"], { hits: 1, points: -0.5 });
});

test("ruleScore() takes half a point for a line of three pieces", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 0, y: 0, type: "puck" as const },
      { x: 6, y: 0, type: "blocker" as const },
      { x: 7, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
    ],
  ]);

  assertEquals(result.rules["stack"], { hits: 1, points: -0.5 });
});

test("ruleScore() takes half a point for using few squares", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
  ]);

  assertEquals(result.rules["small-area"], { hits: 1, points: -0.5 });
});

test("ruleScore() adds half a point from 22 squares", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" as const }],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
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
      { x: 0, y: 7 },
    ],
  ]);

  assertEquals(result.rules["large-area"], { hits: 1, points: 0.5 });
});

test("ruleScore() stops the total at 10", () => {
  const board = {
    destination: { x: 7, y: 7 },
    pieces: [
      { x: 7, y: 0, type: "puck" as const },
      { x: 0, y: 0, type: "blocker" as const },
    ],
    walls: [],
    holes: [],
    portals: [],
  };

  const result = ruleScore(board, [
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 0, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 0, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 0, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 0, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 0, y: 0 },
    ],
    [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ],
    [
      { x: 6, y: 0 },
      { x: 0, y: 0 },
    ],
  ]);

  assertEquals(result.total, 10);
});
