import { assertEquals, assertStrictEquals } from "@std/assert";
import { test } from "bun:test";

import {
  buildProgress,
  decodeProgress,
  getBoardResult,
  encodeProgress,
  getProgress,
  getLevelVsTop,
  isSolved,
  mergeProgress,
  withRated,
  withSolveResult,
} from "@/game/progress.ts";

// getProgress

test("getProgress() leaves a Flash solve out", () => {
  const result = getProgress([
    { puzzleSlug: "a", level: "hard", moves: [1, 2, 3] },
    { puzzleSlug: "a", level: "hard", moves: [1], flash: true },
  ]);

  assertEquals(result, { progress: { a: 3 }, levels: { a: "hard" } });
});

test("getProgress() keeps the fewest moves at the highest level", () => {
  const result = getProgress([
    { puzzleSlug: "a", level: "easy", moves: [1] },
    { puzzleSlug: "a", level: "hard", moves: [1, 2, 3] },
    { puzzleSlug: "a", level: "hard", moves: [1, 2] },
    { puzzleSlug: "a", level: "medium", moves: [1, 2, 3, 4] },
  ]);

  assertEquals(result, { progress: { a: 2 }, levels: { a: "hard" } });
});

// withSolveResult

test("withSolveResult() sets the best, level and stars of a first solve", () => {
  const result = withSolveResult(
    { progress: {}, score: {}, levels: {}, rated: ["b"] },
    {
      slug: "a",
      level: "medium",
      moves: 7,
      flash: false,
      stars: ["solve", "perfect"],
    },
  );

  assertEquals(result, {
    progress: { a: 7 },
    score: { a: ["solve", "perfect"] },
    levels: { a: "medium" },
    rated: ["b"],
  });
});

test("withSolveResult() lets a higher level replace the result", () => {
  const result = withSolveResult(
    {
      progress: { a: 5 },
      score: { a: ["solve", "perfect"] },
      levels: { a: "easy" },
      rated: [],
    },
    { slug: "a", level: "hard", moves: 12, flash: false, stars: ["solve"] },
  );

  assertEquals(result, {
    progress: { a: 12 },
    score: { a: ["solve"] },
    levels: { a: "hard" },
    rated: [],
  });
});

test("withSolveResult() keeps the fewer moves and the better solution's stars at the same level", () => {
  const result = withSolveResult(
    {
      progress: { a: 9 },
      score: { a: ["solve", "first"] },
      levels: { a: "hard" },
      rated: [],
    },
    {
      slug: "a",
      level: "hard",
      moves: 10,
      flash: false,
      stars: ["solve", "perfect"],
    },
  );

  assertEquals(result, {
    progress: { a: 9 },
    score: { a: ["solve", "first"] },
    levels: { a: "hard" },
    rated: [],
  });
});

test("withSolveResult() takes the better moves at the same level", () => {
  const result = withSolveResult(
    {
      progress: { a: 11 },
      score: { a: ["solve"] },
      levels: { a: "hard" },
      rated: [],
    },
    { slug: "a", level: "hard", moves: 10, flash: false, stars: ["solve"] },
  );

  assertEquals(result.progress, { a: 10 });
});

test("withSolveResult() returns the same progress for a lower level", () => {
  const current = {
    progress: { a: 12 },
    score: { a: ["solve" as const] },
    levels: { a: "hard" as const },
    rated: [],
  };

  const result = withSolveResult(current, {
    slug: "a",
    level: "easy",
    moves: 5,
    flash: false,
    stars: ["solve", "perfect"],
  });

  assertStrictEquals(result, current);
});

test("withSolveResult() gives a Flash solve a Flash star and no best or level", () => {
  const result = withSolveResult(
    { progress: {}, score: {}, levels: {}, rated: [] },
    { slug: "a", level: "hard", moves: 4, flash: true, stars: ["flash"] },
  );

  assertEquals(result, {
    progress: {},
    score: { a: ["flash"] },
    levels: {},
    rated: [],
  });
});

test("withSolveResult() leaves a solved puzzle alone for a Flash solve", () => {
  const current = {
    progress: { a: 12 },
    score: { a: ["solve" as const] },
    levels: { a: "hard" as const },
    rated: [],
  };

  const result = withSolveResult(current, {
    slug: "a",
    level: "hard",
    moves: 4,
    flash: true,
    stars: ["solve"],
  });

  assertStrictEquals(result, current);
});

test("withSolveResult() puts a full solve in place of a Flash star", () => {
  const result = withSolveResult(
    { progress: {}, score: { a: ["flash"] }, levels: {}, rated: [] },
    { slug: "a", level: "hard", moves: 12, flash: false, stars: ["solve"] },
  );

  assertEquals(result.score, { a: ["solve"] });
});

// encode / decode

test("decodeProgress() round trips no solves", () => {
  const result = decodeProgress(encodeProgress({}, []), []);

  assertEquals(result, { progress: {}, score: {}, levels: {}, rated: [] });
});

test("decodeProgress() round trips moves, stars and level", () => {
  const entries = [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ];
  const progress = { a: 6, b: 11 };
  const score = {
    a: ["solve" as const],
    b: ["solve" as const, "perfect" as const, "first" as const],
  };
  const levels = { a: "easy" as const, b: "hard" as const };

  const result = decodeProgress(
    encodeProgress(progress, entries, { score, levels }),
    entries,
  );

  assertEquals(result, { progress, score, levels, rated: [] });
});

test("decodeProgress() round trips the medium level", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress({ a: 8 }, entries, { levels: { a: "medium" } }),
    entries,
  );

  assertEquals(result.levels, { a: "medium" });
});

test("decodeProgress() round trips a Flash star with no level", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress({}, entries, { score: { a: ["flash"] } }),
    entries,
  );

  assertEquals(result, {
    progress: {},
    score: { a: ["flash"] },
    levels: {},
    rated: [],
  });
});

test("decodeProgress() round trips dailies with gaps and the reserved puzzles", () => {
  const entries = [
    { slug: "daily-1", number: 1 },
    { slug: "daily-90", number: 90 },
  ];
  const progress = { tutorial: 4, loke: 21, "daily-1": 7, "daily-90": 5 };

  const result = decodeProgress(encodeProgress(progress, entries), entries);

  assertEquals(result.progress, progress);
});

test("decodeProgress() round trips rated puzzles, solved or not", () => {
  const entries = [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ];
  const bytes = encodeProgress({ a: 7 }, entries, { rated: ["a", "b"] });

  const result = decodeProgress(bytes, entries);

  assertEquals(result.rated, ["a", "b"]);
});

test("decodeProgress() keeps the stars of a rated puzzle", () => {
  const entries = [{ slug: "a", number: 1 }];
  const bytes = encodeProgress({ a: 7 }, entries, {
    score: { a: ["solve", "first"] },
    levels: { a: "hard" },
    rated: ["a"],
  });

  const result = decodeProgress(bytes, entries);

  assertEquals(result.score, { a: ["solve", "first"] });
});

test("decodeProgress() doesn't count a rated, unsolved puzzle as solved", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(
    encodeProgress({}, entries, { rated: ["a"] }),
    entries,
  );

  assertEquals(result.progress, {});
});

test("decodeProgress() skips a number the manifest no longer has", () => {
  const bytes = encodeProgress({ a: 7, b: 8 }, [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ]);

  const result = decodeProgress(bytes, [{ slug: "a", number: 1 }]);

  assertEquals(result.progress, { a: 7 });
});

test("encodeProgress() drops a slug with no number or reserved slot", () => {
  const entries = [{ slug: "a", number: 1 }];
  const bytes = encodeProgress({ gone: 8, a: 6 }, entries, {
    score: { gone: ["solve"] },
    levels: { gone: "hard" },
    rated: ["gone"],
  });

  const result = decodeProgress(bytes, entries);

  assertEquals(result.progress, { a: 6 });
});

test("encodeProgress() takes two bytes per puzzle number up to the highest solved", () => {
  const result = encodeProgress({ a: 6 }, [{ slug: "a", number: 2_700 }]);

  // Slot 0 is unused; dailies start at 1
  assertEquals(result.length, 2_701 * 2);
});

test("encodeProgress() clamps moves into a byte", () => {
  const entries = [{ slug: "a", number: 1 }];

  const result = decodeProgress(encodeProgress({ a: 900 }, entries), entries);

  assertEquals(result.progress, { a: 255 });
});

// buildProgress

test("buildProgress() counts a solve with no level at the authored level", () => {
  const result = buildProgress(
    {
      best: [{ slug: "a", level: null, moves: 10 }],
      stars: [{ slug: "a", level: null, kinds: ["solve", "perfect"] }],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: { a: 10 },
    score: { a: ["solve", "perfect"] },
    levels: { a: "hard" },
    rated: [],
  });
});

test("buildProgress() takes the highest level, and the moves played after its start", () => {
  const result = buildProgress(
    {
      best: [
        { slug: "a", level: "easy", moves: 10 },
        { slug: "a", level: "medium", moves: 9 },
      ],
      stars: [
        { slug: "a", level: "easy", kinds: ["solve", "perfect"] },
        { slug: "a", level: "medium", kinds: ["solve"] },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: { a: 7 },
    score: { a: ["solve"] },
    levels: { a: "medium" },
    rated: [],
  });
});

test("buildProgress() joins a level and an old solve at the authored level", () => {
  const result = buildProgress(
    {
      best: [
        { slug: "a", level: null, moves: 12 },
        { slug: "a", level: "hard", moves: 11 },
      ],
      stars: [
        { slug: "a", level: null, kinds: ["solve"] },
        { slug: "a", level: "hard", kinds: ["solve", "first"] },
      ],
      flash: [],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.score, { a: ["solve", "first"] });
});

test("buildProgress() gives a puzzle with only a Flash solve a Flash star", () => {
  const result = buildProgress(
    { best: [], stars: [], flash: ["a"], rated: [] },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: {},
    score: { a: ["flash"] },
    levels: {},
    rated: [],
  });
});

test("buildProgress() lets a full solve take the place of a Flash star", () => {
  const result = buildProgress(
    {
      best: [{ slug: "a", level: "hard", moves: 11 }],
      stars: [{ slug: "a", level: "hard", kinds: ["solve"] }],
      flash: ["a"],
      rated: [],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result.score, { a: ["solve"] });
});

test("buildProgress() leaves out puzzles the manifest lacks", () => {
  const result = buildProgress(
    {
      best: [{ slug: "gone", level: "hard", moves: 9 }],
      stars: [{ slug: "gone", level: "hard", kinds: ["solve"] }],
      flash: ["gone"],
      rated: ["gone"],
    },
    [{ slug: "a", minMoves: 10 }],
  );

  assertEquals(result, {
    progress: {},
    score: {},
    levels: {},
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
  const result = isSolved("a", { progress: {}, score: { a: ["flash"] } });

  assertEquals(result, true);
});

test("isSolved() doesn't count a puzzle with neither", () => {
  const result = isSolved("a", { progress: {}, score: {} });

  assertEquals(result, false);
});

test("getLevelVsTop is the same at the top level", () => {
  const result = getLevelVsTop("medium", "medium");

  assertEquals(result, "same");
});

test("getLevelVsTop is the same with no level solved", () => {
  const result = getLevelVsTop(undefined, "hard");

  assertEquals(result, "same");
});

test("getLevelVsTop is above a lower top level", () => {
  const result = getLevelVsTop("easy", "hard");

  assertEquals(result, "above");
});

test("getLevelVsTop is below a higher top level", () => {
  const result = getLevelVsTop("hard", "easy");

  assertEquals(result, "below");
});

test("mergeProgress() takes a higher level from the store", () => {
  const result = mergeProgress(
    {
      progress: { a: 4 },
      score: { a: ["solve", "perfect"] },
      levels: { a: "easy" },
      rated: [],
    },
    {
      progress: { a: 12 },
      score: { a: ["solve"] },
      levels: { a: "hard" },
      rated: [],
    },
  );

  assertEquals(result, {
    progress: { a: 12 },
    score: { a: ["solve"] },
    levels: { a: "hard" },
    rated: [],
  });
});

test("mergeProgress() keeps the cookie's stars over a lower level from the store", () => {
  const result = mergeProgress(
    {
      progress: { a: 9 },
      score: { a: ["solve", "perfect"] },
      levels: { a: "hard" },
      rated: [],
    },
    {
      progress: { a: 6 },
      score: { a: ["solve"] },
      levels: { a: "easy" },
      rated: [],
    },
  );

  assertEquals(result, {
    progress: { a: 9 },
    score: { a: ["solve", "perfect"] },
    levels: { a: "hard" },
    rated: [],
  });
});

test("mergeProgress() keeps a solve the store doesn't have yet", () => {
  const result = mergeProgress(
    {
      progress: { a: 6 },
      score: { a: ["solve"] },
      levels: { a: "medium" },
      rated: [],
    },
    { progress: {}, score: {}, levels: {}, rated: [] },
  );

  assertEquals(result, {
    progress: { a: 6 },
    score: { a: ["solve"] },
    levels: { a: "medium" },
    rated: [],
  });
});

test("mergeProgress() adds a Flash star from the store", () => {
  const result = mergeProgress(
    { progress: {}, score: {}, levels: {}, rated: [] },
    { progress: {}, score: { a: ["flash"] }, levels: {}, rated: [] },
  );

  assertEquals(result.score, { a: ["flash"] });
});

test("mergeProgress() unites the rated puzzles", () => {
  const result = mergeProgress(
    { progress: {}, score: {}, levels: {}, rated: ["a", "b"] },
    { progress: {}, score: {}, levels: {}, rated: ["b", "c"] },
  );

  assertEquals(result.rated, ["a", "b", "c"]);
});

// getBoardResult

test("getBoardResult() gives the player's result on the puzzle", () => {
  const result = getBoardResult(
    "a",
    { progress: { a: 9 }, score: { a: ["solve"] }, levels: { a: "hard" } },
    { flash: false, level: "hard", puzzle: { minMoves: 9 } },
  );

  assertEquals(result, {
    stars: ["solve"],
    levelVsTop: "same",
    hasSolved: true,
    bestMoves: 9,
  });
});

test("getBoardResult() places a lower level below the player's top one", () => {
  const result = getBoardResult(
    "a",
    { progress: { a: 9 }, score: {}, levels: { a: "hard" } },
    { flash: false, level: "easy", puzzle: { minMoves: 9 } },
  );

  assertEquals(result.levelVsTop, "below");
});

test("getBoardResult() shows no best in Flash", () => {
  const result = getBoardResult(
    "a",
    { progress: { a: 9 }, score: {}, levels: {} },
    { flash: true, level: null, puzzle: { minMoves: 9 } },
  );

  assertEquals(result.bestMoves, undefined);
});
