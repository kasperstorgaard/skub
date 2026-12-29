import { assertEquals, assertStringIncludes } from "@std/assert";
import { test } from "bun:test";

import { readBackup } from "./deno-backup.ts";

test("readBackup() takes a solve's time from its id", () => {
  const lines = [
    {
      key: ["solutions_by_puzzle", "ada", "01arz3ndektsv4rrffq69g5fav"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fav",
        puzzleSlug: "ada",
        name: "Bo",
        moves: [],
      },
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 8 }]);

  assertEquals(result.solves[0].at, 1469922850259);
});

test("readBackup() gives a full solve the puzzle's level", () => {
  const lines = [
    {
      key: ["solutions_by_puzzle", "ada", "01arz3ndektsv4rrffq69g5fav"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fav",
        puzzleSlug: "ada",
        name: "Bo",
        moves: [],
      },
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 8 }]);

  assertEquals(result.solves[0].level, "medium");
});

test("readBackup() keeps who found a path first", () => {
  const lines = [
    {
      key: ["solutions_by_puzzle", "ada", "01arz3ndektsv4rrffq69g5fav"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fav",
        puzzleSlug: "ada",
        name: "Bo",
        moves: [],
        userId: "u1",
        first: true,
      },
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 8 }]);

  assertEquals(result.solves[0].isFirst, true);
});

test("readBackup() keeps a solve that has no player", () => {
  const lines = [
    {
      key: ["solutions_by_puzzle", "ada", "01arz3ndektsv4rrffq69g5fav"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fav",
        puzzleSlug: "ada",
        name: "Bo",
        moves: [],
      },
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 8 }]);

  assertEquals(result.solves[0].playerId, null);
});

test("readBackup() counts solves on unknown puzzles per slug", () => {
  const lines = [
    {
      key: ["solutions_by_puzzle", "gone", "01arz3ndektsv4rrffq69g5fav"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fav",
        puzzleSlug: "gone",
        name: "Bo",
        moves: [],
      },
    },
    {
      key: ["solutions_by_puzzle", "gone", "01arz3ndektsv4rrffq69g5faw"],
      value: {
        id: "01arz3ndektsv4rrffq69g5faw",
        puzzleSlug: "gone",
        name: "Bo",
        moves: [],
      },
    },
  ];

  const result = readBackup(lines, []);

  assertEquals(result.unknownPuzzles, { gone: 2 });
});

test("readBackup() reads one of a solution's copies", () => {
  const value = {
    id: "01arz3ndektsv4rrffq69g5fav",
    puzzleSlug: "ada",
    name: "Bo",
    moves: [],
    userId: "u1",
  };
  const lines = [
    { key: ["solutions_by_puzzle", "ada", value.id], value },
    { key: ["solutions_by_puzzle_canonical", "ada", "path", value.id], value },
    { key: ["solutions_by_user", "u1", value.id], value },
    { key: ["solutions_by_user_puzzle", "u1", "ada", value.id], value },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 8 }]);

  assertEquals(result.solves.length, 1);
});

test("readBackup() counts a skill level as a done tutorial", () => {
  const lines = [
    { key: ["user", "u1"], value: { id: "u1", skillLevel: "beginner" } },
  ];

  const result = readBackup(lines, []);

  assertEquals(result.players[0].tutorialDone, true);
});

test("readBackup() counts finished onboarding as a done tutorial", () => {
  const lines = [
    {
      key: ["user", "u1"],
      value: { id: "u1", skillLevel: null, onboarding: "done" },
    },
  ];

  const result = readBackup(lines, []);

  assertEquals(result.players[0].tutorialDone, true);
});

test("readBackup() leaves the tutorial unset when it isn't done", () => {
  const lines = [
    {
      key: ["user", "u1"],
      value: { id: "u1", skillLevel: null, onboarding: "started" },
    },
  ];

  const result = readBackup(lines, []);

  assertEquals("tutorialDone" in result.players[0], false);
});

test("readBackup() takes a player's id from the key", () => {
  const lines = [{ key: ["user", "u1"], value: { name: "Bo" } }];

  const result = readBackup(lines, []);

  assertEquals(result.players[0].id, "u1");
});

test("readBackup() writes a draft as markdown, for a player with no record", () => {
  const lines = [
    {
      key: ["user", "u1", "puzzle_draft"],
      value: {
        name: "",
        slug: "",
        createdAt: { $date: "2026-03-01T10:00:00.000Z" },
        minMoves: 0,
        board: { pieces: [{ x: 0, y: 0, type: "puck" }], walls: [] },
      },
    },
  ];

  const result = readBackup(lines, []);

  assertStringIncludes(String(result.players[0].draft), "1 @");
});

test("readBackup() turns a feedback date into epoch ms", () => {
  const lines = [
    {
      key: ["feedback", "f1"],
      value: {
        id: "f1",
        userId: "u1",
        source: "panel",
        createdAt: { $date: "1970-01-01T00:00:01.000Z" },
      },
    },
  ];

  const result = readBackup(lines, []);

  assertEquals(result.feedback[0].at, 1000);
});

test("readBackup() expects a pioneer solve and a perfect solve as both", () => {
  const move = [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
  ];
  const lines = [
    {
      key: ["solutions_by_puzzle", "ada", "a"],
      value: {
        id: "a",
        puzzleSlug: "ada",
        name: "A",
        userId: "u1",
        first: true,
        moves: [move, move, move],
      },
    },
    {
      key: ["solutions_by_puzzle", "ada", "b"],
      value: {
        id: "b",
        puzzleSlug: "ada",
        name: "A",
        userId: "u1",
        moves: [move],
      },
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 1 }]);

  assertEquals(result.scores, [
    {
      playerId: "u1",
      slug: "ada",
      score: { stars: ["solve", "perfect"], pioneer: true },
    },
  ]);
});

test("readBackup() expects the old app's stars merged with a perfect solve", () => {
  const move = [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
  ];
  const lines = [
    {
      key: ["solution_score_by_user_puzzle", "u1", "ada"],
      value: ["solve", "first"],
    },
    {
      key: ["solutions_by_puzzle", "ada", "b"],
      value: {
        id: "b",
        puzzleSlug: "ada",
        name: "A",
        userId: "u1",
        moves: [move],
      },
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 1 }]);

  assertEquals(result.scores, [
    {
      playerId: "u1",
      slug: "ada",
      score: { stars: ["solve", "perfect"], pioneer: true },
    },
  ]);
});

test("readBackup() keeps an old star the solves don't produce", () => {
  const lines = [
    {
      key: ["solution_score_by_user_puzzle", "u1", "ada"],
      value: ["solve", "perfect"],
    },
  ];

  const result = readBackup(lines, [{ slug: "ada", minMoves: 1 }]);

  assertEquals(result.scores, [
    {
      playerId: "u1",
      slug: "ada",
      score: { stars: ["solve", "perfect"], pioneer: false },
    },
  ]);
});

test("readBackup() leaves Flash solves behind and keeps a puzzle solved both ways", () => {
  const lines = [
    {
      key: ["solutions_by_puzzle", "ada", "01arz3ndektsv4rrffq69g5fav"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fav",
        puzzleSlug: "ada",
        name: "Bo",
        userId: "bo",
        moves: [],
        flash: true,
      },
    },
    {
      key: ["solutions_by_puzzle", "bea", "01arz3ndektsv4rrffq69g5faw"],
      value: {
        id: "01arz3ndektsv4rrffq69g5faw",
        puzzleSlug: "bea",
        name: "Bo",
        userId: "bo",
        moves: [],
        flash: true,
      },
    },
    {
      key: ["solutions_by_puzzle", "bea", "01arz3ndektsv4rrffq69g5fax"],
      value: {
        id: "01arz3ndektsv4rrffq69g5fax",
        puzzleSlug: "bea",
        name: "Bo",
        userId: "bo",
        moves: [],
      },
    },
    { key: ["solution_score_by_user_puzzle", "bo", "ada"], value: ["flash"] },
  ];

  const result = readBackup(lines, [
    { slug: "ada", minMoves: 8 },
    { slug: "bea", minMoves: 8 },
  ]);

  assertEquals(
    {
      solves: result.solves.map(({ id }) => id),
      scores: result.scores,
      flashLeftOut: result.flashLeftOut,
    },
    {
      solves: ["01arz3ndektsv4rrffq69g5fax"],
      scores: [
        {
          playerId: "bo",
          slug: "bea",
          score: { stars: ["solve", "perfect"], pioneer: false },
        },
      ],
      flashLeftOut: 2,
    },
  );
});
