import { assertEquals, assertStrictEquals } from "@std/assert";
import { test } from "bun:test";

import {
  buildProgress,
  decodeProgress,
  getBoardResult,
  encodeProgress,
  getTopSolvedLevel,
  isSolved,
  mergeProgress,
  withRated,
  withSolveResult,
} from "@/game/progress.ts";

// withSolveResult

test("withSolveResult() sets the best, moves and stars of a first solve", () => {
  const result = withSolveResult(
    { progress: {}, score: {}, bests: {}, rated: ["b"] },
    {
      slug: "a",
      level: "medium",
      moves: 7,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result, {
    progress: { a: 7 },
    score: { a: { stars: ["solve", "perfect"], pioneer: false } },
    bests: { a: { medium: 7 } },
    rated: ["b"],
  });
});

test("withSolveResult() takes a solve with more stars", () => {
  const result = withSolveResult(
    {
      progress: { a: 12 },
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: { a: { hard: 12 } },
      rated: [],
    },
    {
      slug: "a",
      level: "medium",
      moves: 7,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result, {
    progress: { a: 7 },
    score: { a: { stars: ["solve", "perfect"], pioneer: false } },
    bests: { a: { medium: 7, hard: 12 } },
    rated: [],
  });
});

test("withSolveResult() takes the fewer moves on equal stars", () => {
  const result = withSolveResult(
    {
      progress: { a: 10 },
      score: { a: { stars: ["solve"], pioneer: true } },
      bests: { a: { hard: 10 } },
      rated: [],
    },
    {
      slug: "a",
      level: "easy",
      moves: 5,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("withSolveResult() takes a pioneer on equal stars and moves", () => {
  const result = withSolveResult(
    {
      progress: { a: 5 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { easy: 5 } },
      rated: [],
    },
    {
      slug: "a",
      level: "medium",
      moves: 5,
      score: { stars: ["solve"], pioneer: true },
    },
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("withSolveResult() keeps the stars over a higher level with fewer", () => {
  const result = withSolveResult(
    {
      progress: { a: 7 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { medium: 7 } },
      rated: [],
    },
    {
      slug: "a",
      level: "hard",
      moves: 12,
      score: { stars: ["solve"], pioneer: false },
    },
  );

  assertEquals(result.progress, { a: 7 });
});

test("withSolveResult() keeps the best of a solve that isn't the result", () => {
  const result = withSolveResult(
    {
      progress: { a: 7 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { medium: 7 } },
      rated: [],
    },
    {
      slug: "a",
      level: "hard",
      moves: 12,
      score: { stars: ["solve"], pioneer: false },
    },
  );

  assertEquals(result.bests, { a: { medium: 7, hard: 12 } });
});

test("withSolveResult() keeps the pioneer on equal stars and fewer moves", () => {
  const result = withSolveResult(
    {
      progress: { a: 7 },
      score: { a: { stars: ["solve", "perfect"], pioneer: true } },
      bests: { a: { medium: 7 } },
      rated: [],
    },
    {
      slug: "a",
      level: "medium",
      moves: 5,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("withSolveResult() takes the fewer moves of a solve that adds no pioneer", () => {
  const result = withSolveResult(
    {
      progress: { a: 7 },
      score: { a: { stars: ["solve", "perfect"], pioneer: true } },
      bests: { a: { medium: 7 } },
      rated: [],
    },
    {
      slug: "a",
      level: "medium",
      moves: 5,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result.progress, { a: 5 });
});

test("withSolveResult() keeps the pioneer under better stars without it", () => {
  const result = withSolveResult(
    {
      progress: { a: 9 },
      score: { a: { stars: ["solve"], pioneer: true } },
      bests: { a: { hard: 9 } },
      rated: [],
    },
    {
      slug: "a",
      level: "easy",
      moves: 4,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result, {
    progress: { a: 4 },
    score: { a: { stars: ["solve", "perfect"], pioneer: true } },
    bests: { a: { easy: 4, hard: 9 } },
    rated: [],
  });
});

test("withSolveResult() adds a pioneer to stars it doesn't beat", () => {
  const result = withSolveResult(
    {
      progress: { a: 5 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { easy: 5 } },
      rated: [],
    },
    {
      slug: "a",
      level: "hard",
      moves: 12,
      score: { stars: ["solve"], pioneer: true },
    },
  );

  assertEquals(result, {
    progress: { a: 5 },
    score: { a: { stars: ["solve", "perfect"], pioneer: true } },
    bests: { a: { easy: 5, hard: 12 } },
    rated: [],
  });
});

test("withSolveResult() keeps a pioneer from another level than the result's", () => {
  const result = withSolveResult(
    {
      progress: { a: 5 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { easy: 5 } },
      rated: [],
    },
    {
      slug: "a",
      level: "hard",
      moves: 12,
      score: { stars: ["solve"], pioneer: true },
    },
  );

  assertEquals(result.bests, { a: { easy: 5, hard: 12 } });
});

test("withSolveResult() puts a perfect solve in place of a one-star result", () => {
  const result = withSolveResult(
    {
      progress: {},
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: {},
      rated: [],
    },
    {
      slug: "a",
      level: "hard",
      moves: 12,
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: false },
  });
});

// encode / decode

test("decodeProgress() round trips no solves", () => {
  const result = decodeProgress(encodeProgress({ bests: {} }, []), []);

  assertEquals(result, {
    progress: {},
    score: {},
    bests: {},
    rated: [],
  });
});

test("decodeProgress() round trips the best at each level", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress({ bests: { a: { easy: 6, medium: 8, hard: 11 } } }, entries),
    entries,
  );

  assertEquals(result.bests, { a: { easy: 6, medium: 8, hard: 11 } });
});

test("decodeProgress() round trips a result past its level's best", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress(
      { bests: { a: { hard: 11 } }, progress: { a: 12 } },
      entries,
    ),
    entries,
  );

  assertEquals(result.progress, { a: 12 });
});

test("decodeProgress() round trips a result and its stars", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress(
      {
        bests: { a: { hard: 11 } },
        progress: { a: 11 },
        score: { a: { stars: ["solve", "perfect"], pioneer: true } },
      },
      entries,
    ),
    entries,
  );

  assertEquals(result, {
    progress: { a: 11 },
    score: { a: { stars: ["solve", "perfect"], pioneer: true } },
    bests: { a: { hard: 11 } },
    rated: [],
  });
});

test("decodeProgress() round trips a star with no best", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress(
      { bests: {}, score: { a: { stars: ["solve"], pioneer: false } } },
      entries,
    ),
    entries,
  );

  assertEquals(result, {
    progress: {},
    score: { a: { stars: ["solve"], pioneer: false } },
    bests: {},
    rated: [],
  });
});

test("decodeProgress() round trips dailies with gaps and the reserved puzzles", () => {
  const entries = [
    { slug: "daily-1", number: 1 },
    { slug: "daily-90", number: 90 },
  ];
  const bests = {
    tutorial: { easy: 4 },
    loke: { hard: 21 },
    "daily-1": { medium: 7 },
    "daily-90": { easy: 5 },
  };

  const result = decodeProgress(encodeProgress({ bests }, entries), entries);

  assertEquals(result.bests, bests);
});

test("decodeProgress() round trips rated puzzles, solved or not", () => {
  const entries = [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ];
  const bytes = encodeProgress(
    { bests: { a: { easy: 6 } }, rated: ["a", "b"] },
    entries,
  );

  const result = decodeProgress(bytes, entries);

  assertEquals(result.rated, ["a", "b"]);
});

test("decodeProgress() keeps the stars of a rated puzzle", () => {
  const entries = [{ slug: "a", number: 1 }];
  const bytes = encodeProgress(
    {
      bests: {},
      score: { a: { stars: ["solve"], pioneer: true } },
      rated: ["a"],
    },
    entries,
  );

  const result = decodeProgress(bytes, entries);

  assertEquals(result.score, { a: { stars: ["solve"], pioneer: true } });
});

test("decodeProgress() doesn't count a rated, unsolved puzzle as solved", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress({ bests: {}, rated: ["a"] }, entries),
    entries,
  );

  assertEquals(result.progress, {});
});

test("decodeProgress() skips a number the manifest no longer has", () => {
  const bytes = encodeProgress({ bests: { a: { easy: 6 }, b: { easy: 5 } } }, [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ]);

  const result = decodeProgress(bytes, [{ slug: "a", number: 1 }]);

  assertEquals(result.bests, { a: { easy: 6 } });
});

test("encodeProgress() drops a slug with no number or reserved slot", () => {
  const entries = [{ slug: "a", number: 1 }];
  const bytes = encodeProgress(
    {
      bests: { gone: { hard: 9 }, a: { easy: 6 } },
      score: { gone: { stars: ["solve"], pioneer: false } },
      rated: ["gone"],
    },
    entries,
  );

  const result = decodeProgress(bytes, entries);

  assertEquals(result.bests, { a: { easy: 6 } });
});

test("encodeProgress() takes five bytes per puzzle number up to the highest solved", () => {
  const result = encodeProgress({ bests: { a: { easy: 6 } } }, [
    { slug: "a", number: 2_700 },
  ]);

  // Slot 0 is unused; dailies start at 1
  assertEquals(result.length, 2_701 * 5);
});

test("encodeProgress() clamps moves into a byte", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress({ bests: { a: { hard: 900 } } }, entries),
    entries,
  );

  assertEquals(result.bests, { a: { hard: 255 } });
});

// buildProgress

test("buildProgress() counts a solve with no level at the authored level", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: null,
          moves: 10,
          score: { stars: ["solve", "perfect"], pioneer: false },
        },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: { a: 10 },
    score: { a: { stars: ["solve", "perfect"], pioneer: false } },
    bests: { a: { hard: 10 } },
    rated: [],
  });
});

test("buildProgress() takes the most stars, with the moves played after that level's start", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: "easy",
          moves: 10,
          score: { stars: ["solve", "perfect"], pioneer: false },
        },
        {
          slug: "a",
          level: "medium",
          moves: 11,
          score: { stars: ["solve"], pioneer: false },
        },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: { a: 6 },
    score: { a: { stars: ["solve", "perfect"], pioneer: false } },
    bests: { a: { easy: 6, medium: 9 } },
    rated: [],
  });
});

test("buildProgress() joins a level and an old solve at the authored level", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: null,
          moves: 12,
          score: { stars: ["solve"], pioneer: false },
        },
        {
          slug: "a",
          level: "hard",
          moves: 11,
          score: { stars: ["solve"], pioneer: true },
        },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.score, { a: { stars: ["solve"], pioneer: true } });
});

test("buildProgress() keeps the better stars over a weaker row after them", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: "hard",
          moves: 12,
          score: { stars: ["solve", "perfect"], pioneer: false },
        },
        {
          slug: "a",
          level: "hard",
          moves: 11,
          score: { stars: ["solve"], pioneer: false },
        },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: false },
  });
});

test("buildProgress() keeps the pioneer of a row with fewer moves and equal stars after it", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: "hard",
          moves: 12,
          score: { stars: ["solve", "perfect"], pioneer: true },
        },
        {
          slug: "a",
          level: "hard",
          moves: 11,
          score: { stars: ["solve", "perfect"], pioneer: false },
        },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("buildProgress() gives a puzzle with only a Flash solve one solve star", () => {
  const result = buildProgress({ solves: [], flash: ["a"], rated: [] }, [
    { slug: "a", minMoves: 10 },
  ]);

  assertEquals(result, {
    progress: {},
    score: { a: { stars: ["solve"], pioneer: false } },
    bests: {},
    rated: [],
  });
});

test("buildProgress() lets a full solve take the place of a Flash solve", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: "hard",
          moves: 11,
          score: { stars: ["solve"], pioneer: false },
        },
      ],
      flash: ["a"],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.score, { a: { stars: ["solve"], pioneer: false } });
});

test("buildProgress() leaves out puzzles the manifest lacks", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "gone",
          level: "hard",
          moves: 9,
          score: { stars: ["solve"], pioneer: false },
        },
      ],
      flash: ["gone"],
      rated: ["gone"],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: {},
    score: {},
    bests: {},
    rated: ["gone"],
  });
});

// withRated

test("withRated() adds a rated puzzle", () => {
  const result = withRated(["daily-1"], "daily-2");

  assertEquals(result, ["daily-1", "daily-2"]);
});

test("withRated() returns the same array for a puzzle already rated", () => {
  const rated = ["daily-1"];

  const result = withRated(rated, "daily-1");

  assertStrictEquals(result, rated);
});

// isSolved

test("isSolved() counts a best", () => {
  const result = isSolved("a", { progress: { a: 5 }, score: {} });

  assertEquals(result, true);
});

test("isSolved() counts any star", () => {
  const result = isSolved("a", {
    progress: {},
    score: { a: { stars: ["solve"], pioneer: false } },
  });

  assertEquals(result, true);
});

test("isSolved() doesn't count a puzzle with neither", () => {
  const result = isSolved("a", { progress: {}, score: {} });

  assertEquals(result, false);
});

test("mergeProgress() takes a result with more stars from the store", () => {
  const result = mergeProgress(
    {
      progress: { a: 12 },
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: { a: { hard: 12 } },
      rated: [],
    },
    {
      progress: { a: 4 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { easy: 4 } },
      rated: [],
    },
  );

  assertEquals(result, {
    progress: { a: 4 },
    score: { a: { stars: ["solve", "perfect"], pioneer: false } },
    bests: { a: { easy: 4, hard: 12 } },
    rated: [],
  });
});

test("mergeProgress() keeps the cookie's stars over fewer from the store", () => {
  const result = mergeProgress(
    {
      progress: { a: 9 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { hard: 9 } },
      rated: [],
    },
    {
      progress: { a: 6 },
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: { a: { easy: 6 } },
      rated: [],
    },
  );

  assertEquals(result, {
    progress: { a: 9 },
    score: { a: { stars: ["solve", "perfect"], pioneer: false } },
    bests: { a: { easy: 6, hard: 9 } },
    rated: [],
  });
});

test("mergeProgress() adds the store's pioneer to a cookie without it", () => {
  const result = mergeProgress(
    {
      progress: { a: 4 },
      score: { a: { stars: ["solve", "perfect"], pioneer: false } },
      bests: { a: { easy: 4 } },
      rated: [],
    },
    {
      progress: { a: 9 },
      score: { a: { stars: ["solve"], pioneer: true } },
      bests: { a: { hard: 9 } },
      rated: [],
    },
  );

  assertEquals(result.score, {
    a: { stars: ["solve", "perfect"], pioneer: true },
  });
});

test("mergeProgress() keeps a solve the store doesn't have yet", () => {
  const result = mergeProgress(
    {
      progress: { a: 6 },
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: { a: { medium: 6 } },
      rated: [],
    },
    { progress: {}, score: {}, bests: {}, rated: [] },
  );

  assertEquals(result, {
    progress: { a: 6 },
    score: { a: { stars: ["solve"], pioneer: false } },
    bests: { a: { medium: 6 } },
    rated: [],
  });
});

test("mergeProgress() adds a star with no best from the store", () => {
  const result = mergeProgress(
    { progress: {}, score: {}, bests: {}, rated: [] },
    {
      progress: {},
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: {},
      rated: [],
    },
  );

  assertEquals(result.score, { a: { stars: ["solve"], pioneer: false } });
});

test("mergeProgress() unites the rated puzzles", () => {
  const result = mergeProgress(
    { progress: {}, score: {}, bests: {}, rated: ["a", "b"] },
    { progress: {}, score: {}, bests: {}, rated: ["b", "c"] },
  );

  assertEquals(result.rated, ["a", "b", "c"]);
});

// getBoardResult

test("getBoardResult() gives the player's result on the puzzle", () => {
  const result = getBoardResult(
    "a",
    {
      progress: { a: 9 },
      score: { a: { stars: ["solve"], pioneer: false } },
      bests: { a: { hard: 9 } },
    },
    { level: "hard" },
  );

  assertEquals(result, {
    hasSolved: true,
    bestMoves: 9,
  });
});

test("getBoardResult() shows no best on a board without a level", () => {
  const result = getBoardResult(
    "a",
    { progress: { a: 9 }, score: {}, bests: { a: { hard: 9 } } },
    { level: null },
  );

  assertEquals(result.bestMoves, undefined);
});

test("buildProgress() keeps the best at every level solved", () => {
  const result = buildProgress(
    {
      solves: [
        {
          slug: "a",
          level: "medium",
          moves: 9,
          score: { stars: ["solve"], pioneer: false },
        },
        {
          slug: "a",
          level: "easy",
          moves: 10,
          score: { stars: ["solve"], pioneer: false },
        },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.bests, { a: { easy: 6, medium: 7 } });
});

test("mergeProgress() takes a lower level's best from the store", () => {
  const result = mergeProgress(
    {
      progress: { a: 12 },
      score: {},
      bests: { a: { hard: 12 } },
      rated: [],
    },
    {
      progress: { a: 12 },
      score: {},
      bests: { a: { easy: 6, hard: 12 } },
      rated: [],
    },
  );

  assertEquals(result.bests, { a: { easy: 6, hard: 12 } });
});

test("getBoardResult() gives the best at the board's level", () => {
  const result = getBoardResult(
    "a",
    { progress: { a: 9 }, score: {}, bests: { a: { easy: 6, hard: 9 } } },
    { level: "easy" },
  );

  assertEquals(result.bestMoves, 6);
});

// getTopSolvedLevel

test("getTopSolvedLevel() gives the highest level with a best", () => {
  const result = getTopSolvedLevel({ easy: 4, medium: 7 });

  assertEquals(result, "medium");
});
