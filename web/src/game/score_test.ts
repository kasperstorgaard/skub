import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  decodeScoreKinds,
  emptyUserScore,
  encodeScoreKinds,
  getHighscore,
  getHighscoreRank,
  getImportedScore,
  mergeScores,
  getProgressScore,
  getSolveScore,
  getTotalScore,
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

test("getSolveScore() gives a new path one move past minimum first", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 8,
      isNewPath: true,
      flash: false,
    }),
    ["solve", "first"],
  );
});

test("getSolveScore() gives a new path two moves past minimum just solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 9,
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

test("getSolveScore() gives a Flash solve in minimum moves one solve star", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: false,
      flash: true,
    }),
    ["solve"],
  );
});

test("getSolveScore() gives a perfect easy solve of a 10-move puzzle just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve"]);
});

test("getSolveScore() gives a perfect easy solve of a 7-move puzzle just solve", () => {
  const result = getSolveScore({ minMoves: 7 }, "easy", {
    moves: 4,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve"]);
});

test("getSolveScore() gives a perfect easy solve of a 5-move puzzle perfect on top of solve", () => {
  const result = getSolveScore({ minMoves: 5 }, "easy", {
    moves: 5,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve", "perfect"]);
});

test("getSolveScore() gives a near-perfect new path on easy below the top solve and first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, ["solve", "first"]);
});

test("getSolveScore() gives an easy solve of a 10-move puzzle in 7 moves just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: false,
    flash: false,
  });

  assertEquals(result, ["solve"]);
});

test("getSolveScore() gives a new path 1 move past an easy level's moves left first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: true,
    flash: false,
  });

  assertEquals(result, ["solve", "first"]);
});

test("getSolveScore() gives a new path 2 moves past an easy level's moves left just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 8,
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

test("getImportedScore() keeps the first of a solve two moves past minimum", () => {
  const result = getImportedScore(puzzle, {
    moves: 9,
    isFirst: true,
    flash: false,
  });

  assertEquals(result, ["solve", "first"]);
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

  assertEquals(result, ["solve", "perfect"]);
});

test("getTotalScore() gives 50 points a star", () => {
  assertEquals(getTotalScore({ solve: 12, perfect: 4, first: 1 }), 850);
});

test("getHighscoreRank() reads points, then pioneers", () => {
  const result = getHighscoreRank({ ...emptyUserScore, solve: 6, first: 2 });

  assertEquals(result, [400, 2]);
});

test("decodeScoreKinds() reads an old Flash cookie bit as one solve", () => {
  const result = decodeScoreKinds(8);

  assertEquals(result, ["solve"]);
});

test("decodeScoreKinds() reads back every kind in display order", () => {
  assertEquals(
    decodeScoreKinds(encodeScoreKinds(["first", "perfect", "solve"])),
    ["solve", "perfect", "first"],
  );
});

test("getProgressScore() counts each kind across puzzles", () => {
  assertEquals(
    getProgressScore({
      boxy: ["solve", "perfect"],
      lone: ["solve", "first"],
      loke: ["solve"],
    }),
    { solve: 3, perfect: 1, first: 1 },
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

test("mergeScores keeps the better stars and the pioneer of either", () => {
  const result = mergeScores(["solve", "first"], ["solve", "perfect"]);

  assertEquals(result, ["solve", "perfect", "first"]);
});

test("mergeScores gives the same result in either order", () => {
  const result = mergeScores(["solve", "perfect"], ["solve", "first"]);

  assertEquals(result, ["solve", "perfect", "first"]);
});
