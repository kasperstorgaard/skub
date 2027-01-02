import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  decodeScore,
  emptyUserScore,
  encodeScore,
  getHighscore,
  getHighscoreRank,
  getImportedScore,
  getProgressScore,
  getSolveScore,
  getStarCeiling,
  getTotalScore,
  isScored,
  getUrlStars,
  mergeScores,
  getBetterScore,
} from "@/game/score.ts";

// A 7-move puzzle: perfect is 7.
const puzzle = { minMoves: 7 };

test("getSolveScore() gives a long solve on a known path just solve", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 11,
      isNewPath: false,
    }),
    { stars: 1, pioneer: false },
  );
});

test("getSolveScore() gives a minimum-moves solve at the top level three stars", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: false,
    }),
    { stars: 3, pioneer: false },
  );
});

test("getSolveScore() gives a new path one move past minimum two stars and first", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 8,
      isNewPath: true,
    }),
    { stars: 2, pioneer: true },
  );
});

test("getSolveScore() gives a new path two moves past minimum two stars", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 9,
      isNewPath: true,
    }),
    { stars: 2, pioneer: false },
  );
});

test("getSolveScore() gives the first perfect solve of a puzzle three stars and first", () => {
  assertEquals(
    getSolveScore(puzzle, "medium", {
      moves: 7,
      isNewPath: true,
    }),
    { stars: 3, pioneer: true },
  );
});

test("getSolveScore() gives a perfect easy solve of a 10-move puzzle just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: false,
  });

  assertEquals(result, { stars: 1, pioneer: false });
});

test("getSolveScore() gives a perfect easy solve of a 7-move puzzle two stars", () => {
  const result = getSolveScore({ minMoves: 7 }, "easy", {
    moves: 5,
    isNewPath: false,
  });

  assertEquals(result, { stars: 2, pioneer: false });
});

test("getSolveScore() gives an easy solve of a 7-move puzzle one move over one star", () => {
  const result = getSolveScore({ minMoves: 7 }, "easy", {
    moves: 6,
    isNewPath: false,
  });

  assertEquals(result, { stars: 1, pioneer: false });
});

test("getSolveScore() gives a perfect easy solve of a 5-move puzzle three stars", () => {
  const result = getSolveScore({ minMoves: 5 }, "easy", {
    moves: 5,
    isNewPath: false,
  });

  assertEquals(result, { stars: 3, pioneer: false });
});

test("getSolveScore() gives a near-perfect new path on easy below the top solve and first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 6,
    isNewPath: true,
  });

  assertEquals(result, { stars: 1, pioneer: true });
});

test("getSolveScore() gives an easy solve of a 10-move puzzle in 7 moves just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: false,
  });

  assertEquals(result, { stars: 1, pioneer: false });
});

test("getSolveScore() gives a new path 1 move past an easy level's moves left first", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 7,
    isNewPath: true,
  });

  assertEquals(result, { stars: 1, pioneer: true });
});

test("getSolveScore() gives a new path 2 moves past an easy level's moves left just solve", () => {
  const result = getSolveScore({ minMoves: 10 }, "easy", {
    moves: 8,
    isNewPath: true,
  });

  assertEquals(result, { stars: 1, pioneer: false });
});

test("getSolveScore() gives a medium solve of a 9-move puzzle in 7 moves perfect on top of solve", () => {
  const result = getSolveScore({ minMoves: 9 }, "medium", {
    moves: 7,
    isNewPath: false,
  });

  assertEquals(result, { stars: 2, pioneer: false });
});

test("getImportedScore() keeps the first of a solve two moves past minimum", () => {
  const result = getImportedScore(puzzle, {
    moves: 9,
    isFirst: true,
  });

  assertEquals(result, { stars: 1, pioneer: true });
});

test("getUrlStars() gives a shortest solve on a level above the puzzle's top three stars", () => {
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

  assertEquals(result, { stars: 3, pioneer: false });
});

test("getTotalScore() gives 50 points a star", () => {
  assertEquals(getTotalScore({ solve: 12, perfect: 4, first: 1 }), 850);
});

test("getHighscoreRank() reads points, then pioneers", () => {
  const result = getHighscoreRank({ ...emptyUserScore, solve: 6, first: 2 });

  assertEquals(result, [400, 2]);
});

test("decodeScore() ignores an old Flash cookie bit", () => {
  const result = decodeScore(8);

  assertEquals(result, { stars: 0, pioneer: false });
});

test("decodeScore() reads back every kind in display order", () => {
  const result = decodeScore(encodeScore({ stars: 2, pioneer: true }));

  assertEquals(result, { stars: 2, pioneer: true });
});

test("getProgressScore() counts each kind across puzzles", () => {
  assertEquals(
    getProgressScore({
      boxy: { stars: 2, pioneer: false },
      lone: { stars: 1, pioneer: true },
      loke: { stars: 1, pioneer: false },
    }),
    { solve: 3, perfect: 1, first: 1 },
  );
});

test("getHighscore() adds each player's kinds across puzzles", () => {
  const highscore = getHighscore([
    new Map([["ane", { stars: 2, pioneer: false }]]),
    new Map([["ane", { stars: 1, pioneer: false }]]),
  ]);

  assertEquals(highscore, [
    { userId: "ane", userScore: { ...emptyUserScore, solve: 2, perfect: 1 } },
  ]);
});

test("getHighscore() ranks players by points", () => {
  const highscore = getHighscore([
    new Map([
      ["ane", { stars: 1, pioneer: false }],
      ["bo", { stars: 2, pioneer: false }],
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
      ["ane", { stars: 2, pioneer: false }],
      ["bo", { stars: 1, pioneer: true }],
    ]),
  ]);

  assertEquals(
    highscore.map((entry) => entry.userId),
    ["bo", "ane"],
  );
});

test("getBetterScore() takes the pioneer solve on equal points", () => {
  const result = getBetterScore(
    { stars: 2, pioneer: false },
    { stars: 1, pioneer: true },
  );

  assertEquals(result, { stars: 1, pioneer: true });
});

test("mergeScores keeps the better stars and the pioneer of either", () => {
  const result = mergeScores(
    { stars: 1, pioneer: true },
    { stars: 2, pioneer: false },
  );

  assertEquals(result, { stars: 2, pioneer: true });
});

test("mergeScores gives the same result in either order", () => {
  const result = mergeScores(
    { stars: 2, pioneer: false },
    { stars: 1, pioneer: true },
  );

  assertEquals(result, { stars: 2, pioneer: true });
});

test("isScored() is false for no score", () => {
  const result = isScored(undefined);

  assertEquals(result, false);
});

test("isScored() is true for a score of one star", () => {
  const result = isScored({ stars: 1, pioneer: false });

  assertEquals(result, true);
});

test("isScored() is true for a pioneer alone", () => {
  const result = isScored({ stars: 0, pioneer: true });

  assertEquals(result, true);
});

test("isScored() is false for no stars and no pioneer", () => {
  const result = isScored({ stars: 0, pioneer: false });

  assertEquals(result, false);
});

test("decodeScore() reads the first bit as a pioneer beside the stars", () => {
  const result = decodeScore(5);

  assertEquals(result, { stars: 1, pioneer: true });
});

test("getSolveScore() gives a perfect hard solve three stars", () => {
  const result = getSolveScore({ minMoves: 10 }, "hard", {
    moves: 10,
    isNewPath: false,
  });

  assertEquals(result, { stars: 3, pioneer: false });
});

test("getSolveScore() gives a hard solve one move past minimum two stars", () => {
  const result = getSolveScore({ minMoves: 10 }, "hard", {
    moves: 11,
    isNewPath: false,
  });

  assertEquals(result, { stars: 2, pioneer: false });
});

test("getSolveScore() gives a hard solve two moves past minimum two stars", () => {
  const result = getSolveScore({ minMoves: 10 }, "hard", {
    moves: 12,
    isNewPath: false,
  });

  assertEquals(result, { stars: 2, pioneer: false });
});

test("getSolveScore() gives a hard solve three moves past minimum one star", () => {
  const result = getSolveScore({ minMoves: 10 }, "hard", {
    moves: 13,
    isNewPath: false,
  });

  assertEquals(result, { stars: 1, pioneer: false });
});

test("getSolveScore() gives a perfect medium solve below the top two stars", () => {
  const result = getSolveScore({ minMoves: 10 }, "medium", {
    moves: 8,
    isNewPath: false,
  });

  assertEquals(result, { stars: 2, pioneer: false });
});

test("getSolveScore() gives a medium solve below the top one move over one star", () => {
  const result = getSolveScore({ minMoves: 10 }, "medium", {
    moves: 9,
    isNewPath: false,
  });

  assertEquals(result, { stars: 1, pioneer: false });
});

test("decodeScore() reads back three stars", () => {
  const result = decodeScore(encodeScore({ stars: 3, pioneer: false }));

  assertEquals(result, { stars: 3, pioneer: false });
});

test("decodeScore() reads back three stars with a pioneer", () => {
  const result = decodeScore(encodeScore({ stars: 3, pioneer: true }));

  assertEquals(result, { stars: 3, pioneer: true });
});

test("decodeScore() reads an old two-star byte as two stars", () => {
  const result = decodeScore(3);

  assertEquals(result, { stars: 2, pioneer: false });
});

test("decodeScore() reads an old two-star pioneer byte as two stars and a pioneer", () => {
  const result = decodeScore(7);

  assertEquals(result, { stars: 2, pioneer: true });
});

test("getProgressScore() counts the stars past the first as perfect", () => {
  const result = getProgressScore({
    boxy: { stars: 3, pioneer: false },
  });

  assertEquals(result, { solve: 1, perfect: 2, first: 0 });
});

test("getTotalScore() gives a three-star pioneer solve 200 points", () => {
  const result = getTotalScore(
    getProgressScore({ boxy: { stars: 3, pioneer: true } }),
  );

  assertEquals(result, 200);
});

test("getStarCeiling() gives the top level three stars", () => {
  const result = getStarCeiling({ minMoves: 10 }, "hard");

  assertEquals(result, 3);
});

test("getStarCeiling() gives one level below the top two stars", () => {
  const result = getStarCeiling({ minMoves: 10 }, "medium");

  assertEquals(result, 2);
});

test("getStarCeiling() gives two levels below the top one star", () => {
  const result = getStarCeiling({ minMoves: 10 }, "easy");

  assertEquals(result, 1);
});

test("getStarCeiling() gives the top of a medium puzzle three stars", () => {
  const result = getStarCeiling({ minMoves: 8 }, "medium");

  assertEquals(result, 3);
});
