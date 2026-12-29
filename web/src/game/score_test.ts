import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  decodeScore,
  emptyUserScore,
  encodeScore,
  getHighscore,
  getHighscoreRank,
  getImportedScore,
  mergeScores,
  getProgressScore,
  getSolveScore,
  getTotalScore,
  isScored,
  getUrlStars,
} from "@/game/score.ts";

// A 7-move puzzle: perfect is 7.
const puzzle = { minMoves: 7 };

test("getSolveScore() gives a long solve on a known path just solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 11,
      isNewPath: false,
      flash: false,
    }),
    { stars: ["solve"], pioneer: false },
  );
});

test("getSolveScore() gives a minimum-moves solve perfect on top of solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: false,
      flash: false,
    }),
    { stars: ["solve", "perfect"], pioneer: false },
  );
});

test("getSolveScore() gives a new path one move past minimum first", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 8,
      isNewPath: true,
      flash: false,
    }),
    { stars: ["solve"], pioneer: true },
  );
});

test("getSolveScore() gives a new path two moves past minimum just solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 9,
      isNewPath: true,
      flash: false,
    }),
    { stars: ["solve"], pioneer: false },
  );
});

test("getSolveScore() gives the first perfect solve of a puzzle all three", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: true,
      flash: false,
    }),
    { stars: ["solve", "perfect"], pioneer: true },
  );
});

test("getSolveScore() gives a Flash solve in minimum moves one solve star", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: false,
      flash: true,
    }),
    { stars: ["solve"], pioneer: false },
  );
});

test("getSolveScore() gives a perfect easy solve of a 10-move puzzle just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: false });
});

test("getSolveScore() gives a perfect easy solve of a 7-move puzzle just solve", () => {
  const result = getSolveScore({ minMoves: 7 }, "easy", {
    moves: 4,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: false });
});

test("getSolveScore() gives a perfect easy solve of a 5-move puzzle perfect on top of solve", () => {
  const result = getSolveScore({ minMoves: 5 }, "easy", {
    moves: 5,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: false });
});

test("getSolveScore() gives a near-perfect new path on easy below the top solve and first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: true });
});

test("getSolveScore() gives an easy solve of a 10-move puzzle in 7 moves just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: false });
});

test("getSolveScore() gives a new path 1 move past an easy level's moves left first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: true });
});

test("getSolveScore() gives a new path 2 moves past an easy level's moves left just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 8,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: false });
});

test("getSolveScore() gives a medium solve of a 9-move puzzle in 7 moves perfect on top of solve", () => {
  const result = getSolveScore({ minMoves: 9 }, "medium", {
    moves: 7,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: false });
});

test("getImportedScore() keeps the first of a solve two moves past minimum", () => {
  const result = getImportedScore(puzzle, {
    moves: 9,
    isFirst: true,
    flash: false,
  });

  assertEquals(result, { stars: ["solve"], pioneer: true });
});

test("getUrlStars() gives a shortest solve on the URL's level perfect", () => {
  const result = getUrlStars(
    { minMoves: 1 },
    {
      moves: [
        [
          { x: 0, y: 0 },
          { x: 0, y: 5 },
        ],
      ],
      level: "hard",
    },
  );

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: false });
});

test("getTotalScore() gives 50 points a star", () => {
  assertEquals(getTotalScore({ solve: 12, perfect: 4, first: 1 }), 850);
});

test("getHighscoreRank() reads points, then pioneers", () => {
  const result = getHighscoreRank({ ...emptyUserScore, solve: 6, first: 2 });

  assertEquals(result, [400, 2]);
});

test("decodeScore() reads an old Flash cookie bit as one solve", () => {
  const result = decodeScore(8);

  assertEquals(result, { stars: ["solve"], pioneer: false });
});

test("decodeScore() reads back every kind in display order", () => {
  const result = decodeScore(
    encodeScore({ stars: ["perfect", "solve"], pioneer: true }),
  );

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: true });
});

test("getProgressScore() counts each kind across puzzles", () => {
  assertEquals(
    getProgressScore({
      boxy: { stars: ["solve", "perfect"], pioneer: false },
      lone: { stars: ["solve"], pioneer: true },
      loke: { stars: ["solve"], pioneer: false },
    }),
    { solve: 3, perfect: 1, first: 1 },
  );
});

test("getHighscore() adds each player's kinds across puzzles", () => {
  const highscore = getHighscore([
    new Map([["ane", { stars: ["solve", "perfect"], pioneer: false }]]),
    new Map([["ane", { stars: ["solve"], pioneer: false }]]),
  ]);

  assertEquals(highscore, [
    { userId: "ane", userScore: { ...emptyUserScore, solve: 2, perfect: 1 } },
  ]);
});

test("getHighscore() ranks players by points", () => {
  const highscore = getHighscore([
    new Map([
      ["ane", { stars: ["solve"], pioneer: false }],
      ["bo", { stars: ["solve", "perfect"], pioneer: false }],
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
      ["ane", { stars: ["solve", "perfect"], pioneer: false }],
      ["bo", { stars: ["solve"], pioneer: true }],
    ]),
  ]);

  assertEquals(
    highscore.map((entry) => entry.userId),
    ["bo", "ane"],
  );
});

test("mergeScores keeps the better stars and the pioneer of either", () => {
  const result = mergeScores(
    { stars: ["solve"], pioneer: true },
    { stars: ["solve", "perfect"], pioneer: false },
  );

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: true });
});

test("mergeScores gives the same result in either order", () => {
  const result = mergeScores(
    { stars: ["solve", "perfect"], pioneer: false },
    { stars: ["solve"], pioneer: true },
  );

  assertEquals(result, { stars: ["solve", "perfect"], pioneer: true });
});

test("isScored() is false for no score", () => {
  const result = isScored(undefined);

  assertEquals(result, false);
});

test("isScored() is true for a score of one star", () => {
  const result = isScored({ stars: ["solve"], pioneer: false });

  assertEquals(result, true);
});

test("isScored() is true for a pioneer alone", () => {
  const result = isScored({ stars: [], pioneer: true });

  assertEquals(result, true);
});

test("isScored() is false for no stars and no pioneer", () => {
  const result = isScored({ stars: [], pioneer: false });

  assertEquals(result, false);
});

test("decodeScore() reads the first bit as a pioneer beside the stars", () => {
  const result = decodeScore(5);

  assertEquals(result, { stars: ["solve"], pioneer: true });
});
