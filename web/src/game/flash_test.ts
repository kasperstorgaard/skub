import { assertEquals } from "@std/assert";
import { test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  generateFlashStart,
  getFlashStartLength,
  isStuck,
  shouldStartFlash,
  withFlashStart,
} from "@/game/flash.ts";
import { parsePuzzle } from "@/game/parser.ts";
import type { Move, Puzzle } from "@/game/types.ts";

const solution: Move[] = [
  [
    { x: 0, y: 0 },
    { x: 0, y: 7 },
  ],
  [
    { x: 0, y: 7 },
    { x: 7, y: 7 },
  ],
  [
    { x: 7, y: 7 },
    { x: 7, y: 2 },
  ],
  [
    { x: 7, y: 2 },
    { x: 3, y: 2 },
  ],
];

// A puck in the top-left corner of an open board, two slides from the corner
// opposite.
const puzzle: Puzzle = {
  slug: "corner",
  name: "Corner",
  createdAt: new Date("2026-11-02"),
  difficulty: "easy",
  minMoves: 8,
  board: {
    destination: { x: 7, y: 7 },
    walls: [],
    pieces: [{ x: 0, y: 0, type: "puck" }],
    holes: [],
    portals: [],
  },
};

test("getFlashStartLength() gives 3 moves from 10", () => {
  assertEquals(getFlashStartLength(10), 3);
});

test("getFlashStartLength() gives 2 moves at 9", () => {
  assertEquals(getFlashStartLength(9), 2);
});

test("getFlashStartLength() gives 2 moves from 8", () => {
  assertEquals(getFlashStartLength(8), 2);
});

test("getFlashStartLength() gives 1 move at 7", () => {
  assertEquals(getFlashStartLength(7), 1);
});

test("getFlashStartLength() gives 1 move from 5", () => {
  assertEquals(getFlashStartLength(5), 1);
});

test("getFlashStartLength() gives nothing below 5", () => {
  assertEquals(getFlashStartLength(4), 0);
});

test("withFlashStart() starts the board after the Flash start", () => {
  const flashed = withFlashStart(puzzle, solution.slice(0, 1));
  assertEquals(flashed.board.pieces, [{ x: 0, y: 7, type: "puck" }]);
});

test("withFlashStart() takes the Flash start off the shortest solution", () => {
  const flashed = withFlashStart(puzzle, solution.slice(0, 2));
  assertEquals(flashed.minMoves, 6);
});

test("generateFlashStart() plays 2 moves into an 8-move puzzle", async () => {
  const alice = parsePuzzle(
    await readFile(
      join(import.meta.dir, "../../../deno/static/puzzles/alice.md"),
      "utf8",
    ),
  );
  assertEquals(generateFlashStart(alice)?.length, 2);
});

test("generateFlashStart() gives none below 5 moves", () => {
  assertEquals(generateFlashStart({ ...puzzle, minMoves: 2 }), undefined);
});

test("isStuck() offers Flash after twice the shortest solution in moves", () => {
  assertEquals(isStuck({ moves: 16, reversals: 0 }, 8), true);
});

test("isStuck() holds off before that", () => {
  assertEquals(isStuck({ moves: 15, reversals: 2 }, 8), false);
});

test("isStuck() offers Flash after three times back", () => {
  assertEquals(isStuck({ moves: 4, reversals: 3 }, 8), true);
});

test("shouldStartFlash() starts on the bare URL with Flash left on", () => {
  const result = shouldStartFlash(new URL("https://skub.app/puzzles/corner"), {
    flashOn: true,
    flashLevel: "medium",
  });

  assertEquals(result, true);
});

test("shouldStartFlash() leaves a URL with moves alone", () => {
  const result = shouldStartFlash(
    new URL("https://skub.app/puzzles/corner?moves=A1B2"),
    { flashOn: true, flashLevel: "medium" },
  );

  assertEquals(result, false);
});

test("shouldStartFlash() leaves a URL with a variant alone", () => {
  const result = shouldStartFlash(
    new URL("https://skub.app/puzzles/corner?variant=flash"),
    { flashOn: true, flashLevel: "medium" },
  );

  assertEquals(result, false);
});

test("shouldStartFlash() leaves a URL with other state alone", () => {
  const result = shouldStartFlash(
    new URL("https://skub.app/puzzles/corner?hint=1"),
    { flashOn: true, flashLevel: "medium" },
  );

  assertEquals(result, false);
});

test("shouldStartFlash() stays off without the cookie", () => {
  const result = shouldStartFlash(new URL("https://skub.app/puzzles/corner"), {
    flashOn: false,
    flashLevel: "medium",
  });

  assertEquals(result, false);
});

test("shouldStartFlash() stays off for a puzzle without a Flash start", () => {
  const result = shouldStartFlash(new URL("https://skub.app/puzzles/corner"), {
    flashOn: true,
  });

  assertEquals(result, false);
});
