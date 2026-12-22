import { assertEquals, assertStrictEquals } from "@std/assert";
import { test } from "bun:test";

import {
  decodeScoreKinds,
  emptyUserScore,
  encodeScoreKinds,
  getHighscore,
  getHighscoreRank,
  getNewScore,
  getPastScore,
  getProgressScore,
  getSolveScore,
  getTotalScore,
  withEarned,
  withFirstSolves,
  withScore,
  withSolutionScore,
} from "@/game/score.ts";
import type { Move } from "@/game/types.ts";

// A 7-move puzzle: perfect is 7.
const puzzle = { minMoves: 7 };

test("getSolveScore() gives a long solve on a known path just solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 11,
      isNewPath: false,
      flash: false,
    }),
    ["solve"],
  );
});

test("getSolveScore() gives a minimum-moves solve perfect on top of solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: false,
      flash: false,
    }),
    ["solve", "perfect"],
  );
});

test("getSolveScore() gives a new path two moves past minimum first", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 9,
      isNewPath: true,
      flash: false,
    }),
    ["solve", "first"],
  );
});

test("getSolveScore() gives a new path three moves past minimum just solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 10,
      isNewPath: true,
      flash: false,
    }),
    ["solve"],
  );
});

test("getSolveScore() gives the first perfect solve of a puzzle all three", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: true,
      flash: false,
    }),
    ["solve", "perfect", "first"],
  );
});

test("getSolveScore() gives a Flash solve in minimum moves only Flash", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: false,
      flash: true,
    }),
    ["flash"],
  );
});

test("getSolveScore() gives an easy solve of a 10-move puzzle in 6 moves perfect on top of solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve", "perfect"]);
});

test("getSolveScore() gives an easy solve of a 10-move puzzle in 7 moves just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve"]);
});

test("getSolveScore() gives a new path 2 moves past an easy level's moves left first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 8,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, ["solve", "first"]);
});

test("getSolveScore() gives a new path 3 moves past an easy level's moves left just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 9,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, ["solve"]);
});

test("getSolveScore() gives a medium solve of a 9-move puzzle in 7 moves perfect on top of solve", () => {
  const result = getSolveScore({ minMoves: 9 }, "medium", {
    moves: 7,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve", "perfect"]);
});

test("getNewScore() leaves out what a player earned on an earlier solve", () => {
  // Solved before, now back with the first perfect solve.
  assertEquals(getNewScore(["solve"], ["solve", "perfect", "first"]), [
    "perfect",
    "first",
  ]);
});

test("getNewScore() gives a full solve after Flash solve", () => {
  assertEquals(getNewScore(["flash"], ["solve"]), ["solve"]);
});

test("getNewScore() gives nothing for a solve no better than the best one", () => {
  // A first earlier, a perfect now: one solution each, two kinds each.
  assertEquals(getNewScore(["solve", "first"], ["solve", "perfect"]), []);
});

test("withEarned() keeps a first solution over a perfect one", () => {
  assertEquals(withEarned(["solve", "first"], ["solve", "perfect"]), [
    "solve",
    "first",
  ]);
});

test("getNewScore() gives first to a solve that beats a perfect one with it", () => {
  assertEquals(getNewScore(["solve", "perfect"], ["solve", "first"]), [
    "first",
  ]);
});

test("getNewScore() gives a repeat perfect solve nothing", () => {
  assertEquals(getNewScore(["solve", "perfect"], ["solve", "perfect"]), []);
});

test("withScore() adds one point per new kind to a user score", () => {
  const userScore = { solve: 12, perfect: 4, first: 1, flash: 2 };
  assertEquals(withScore(userScore, ["solve"], ["solve", "perfect", "first"]), {
    solve: 12,
    perfect: 5,
    first: 2,
    flash: 2,
  });
});

test("withScore() moves a Flash point to solve on a full solve", () => {
  const userScore = { solve: 12, perfect: 4, first: 1, flash: 2 };
  assertEquals(withScore(userScore, ["flash"], ["solve", "perfect"]), {
    solve: 13,
    perfect: 5,
    first: 1,
    flash: 1,
  });
});

test("getNewScore() finds nothing new in a Flash solve after a full one", () => {
  assertEquals(getNewScore(["solve"], ["flash"]), []);
});

test("withEarned() swaps Flash for solve, keeping three kinds at most", () => {
  assertEquals(withEarned(["flash"], ["solve", "perfect", "first"]), [
    "solve",
    "perfect",
    "first",
  ]);
});

test("getTotalScore() gives 50 points a star", () => {
  assertEquals(
    getTotalScore({ solve: 12, perfect: 4, first: 1, flash: 2 }),
    950,
  );
});

test("getHighscoreRank() puts a tie on points behind the player with more firsts", () => {
  // Both on 400 points: two firsts beat two perfects.
  const ranks = [
    getHighscoreRank({ ...emptyUserScore, solve: 6, perfect: 2 }),
    getHighscoreRank({ ...emptyUserScore, solve: 6, first: 2 }),
  ].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

  assertEquals(ranks, [
    [400, 0, 2],
    [400, 2, 0],
  ]);
});

// An open board with the puck top left and the destination bottom right: two
// slides either way round, or four by going up the right edge and back.
const corner = { minMoves: 2 };
const downRight: Move[] = [
  [
    { x: 0, y: 0 },
    { x: 0, y: 7 },
  ],
  [
    { x: 0, y: 7 },
    { x: 7, y: 7 },
  ],
];
const rightDown: Move[] = [
  [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ],
  [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ],
];
const theLongWay: Move[] = [
  ...downRight,
  [
    { x: 7, y: 7 },
    { x: 7, y: 0 },
  ],
  [
    { x: 7, y: 0 },
    { x: 7, y: 7 },
  ],
];

test("withFirstSolves() marks the earliest solve of each path", () => {
  assertEquals(
    withFirstSolves([
      { userId: "ane", moves: theLongWay },
      { userId: "bo", moves: theLongWay },
      { userId: "bo", moves: downRight },
      { userId: "ane", moves: downRight },
      { userId: "ane", moves: rightDown },
    ]),
    [
      { userId: "ane", moves: theLongWay, first: true },
      { userId: "bo", moves: theLongWay },
      { userId: "bo", moves: downRight, first: true },
      { userId: "ane", moves: downRight },
      { userId: "ane", moves: rightDown, first: true },
    ],
  );
});

test("withFirstSolves() moves a mark wrongly given to a later solve", () => {
  // Two near-simultaneous solves both claimed the path before claims were atomic.
  assertEquals(
    withFirstSolves([
      { userId: "ane", moves: downRight, first: true },
      { userId: "bo", moves: downRight, first: true },
    ]),
    [
      { userId: "ane", moves: downRight, first: true },
      { userId: "bo", moves: downRight },
    ],
  );
});

test("withFirstSolves() finds no new path in a Flash solve", () => {
  // Flash went down and right first; the later full solve still finds it.
  assertEquals(
    withFirstSolves<{
      userId: string;
      moves: Move[];
      flash?: boolean;
      first?: boolean;
    }>([
      { userId: "ane", moves: downRight, flash: true },
      { userId: "bo", moves: downRight },
    ]),
    [
      { userId: "ane", moves: downRight, flash: true },
      { userId: "bo", moves: downRight, first: true },
    ],
  );
});

test("getPastScore() gives each player the kinds of their best solution", () => {
  const score = getPastScore(corner, "easy", [
    { userId: "ane", moves: theLongWay, first: true },
    { userId: "bo", moves: theLongWay },
    { userId: "bo", moves: downRight, first: true },
    { userId: "ane", moves: downRight },
  ]);

  // Ane's first and perfect came on different solutions; Bo's on one.
  assertEquals(Object.fromEntries(score), {
    ane: ["solve", "first"],
    bo: ["solve", "perfect", "first"],
  });
});

test("getPastScore() turns a Flash solver's star into a solve on a full solve", () => {
  const score = getPastScore(corner, "easy", [
    { userId: "ane", moves: downRight, flash: true },
    { userId: "ane", moves: downRight, first: true },
  ]);

  assertEquals(Object.fromEntries(score), {
    ane: ["solve", "perfect", "first"],
  });
});

test("decodeScoreKinds() reads back every kind but first, in display order", () => {
  assertEquals(
    decodeScoreKinds(encodeScoreKinds(["flash", "perfect", "solve"])),
    ["solve", "perfect", "flash"],
  );
});

test("withSolutionScore() swaps Flash for a full solve's kinds", () => {
  assertEquals(
    withSolutionScore({ "daily-1": ["flash"] }, "daily-1", ["solve", "first"]),
    { "daily-1": ["solve", "first"] },
  );
});

test("withSolutionScore() leaves the score as it was for a repeat solve", () => {
  const score = { "daily-1": ["solve" as const, "perfect" as const] };
  assertStrictEquals(
    withSolutionScore(score, "daily-1", ["solve", "perfect"]),
    score,
  );
});

test("getProgressScore() counts each kind across puzzles", () => {
  assertEquals(
    getProgressScore({
      boxy: ["solve", "perfect"],
      lone: ["solve", "first"],
      loke: ["flash"],
    }),
    { solve: 2, perfect: 1, first: 1, flash: 1 },
  );
});

test("getHighscore() adds each player's kinds across puzzles", () => {
  const highscore = getHighscore([
    new Map([["ane", ["solve", "perfect"]]]),
    new Map([["ane", ["solve"]]]),
  ]);

  assertEquals(highscore, [
    { userId: "ane", userScore: { ...emptyUserScore, solve: 2, perfect: 1 } },
  ]);
});

test("getHighscore() ranks players by points", () => {
  const highscore = getHighscore([
    new Map([
      ["ane", ["solve"]],
      ["bo", ["solve", "perfect"]],
    ]),
  ]);

  assertEquals(
    highscore.map((entry) => entry.userId),
    ["bo", "ane"],
  );
});

test("getHighscore() ranks a tie on points by firsts", () => {
  // 100 each: a first beats a perfect.
  const highscore = getHighscore([
    new Map([
      ["ane", ["solve", "perfect"]],
      ["bo", ["solve", "first"]],
    ]),
  ]);

  assertEquals(
    highscore.map((entry) => entry.userId),
    ["bo", "ane"],
  );
});
