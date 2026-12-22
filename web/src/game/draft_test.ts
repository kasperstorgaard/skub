import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { newPuzzleDraft, remixDraft, slugify } from "./draft.ts";

test("newPuzzleDraft - starts with an empty board", () => {
  const result = newPuzzleDraft(0);

  assertEquals(result.board.pieces, []);
});

test("newPuzzleDraft - starts unnamed", () => {
  const result = newPuzzleDraft(0);

  assertEquals(result.name, "");
});

test("newPuzzleDraft - is created at the time given", () => {
  const result = newPuzzleDraft(1_000);

  assertEquals(result.createdAt, new Date(1_000));
});

test("slugify - joins words with dashes", () => {
  const result = slugify("Corner Turn");

  assertEquals(result, "corner-turn");
});

test("slugify - drops accents and edge punctuation", () => {
  const result = slugify("  Café Crème! ");

  assertEquals(result, "cafe-creme");
});

test("remixDraft - renames the puzzle", () => {
  const puzzle = { name: "Karla", createdAt: new Date(0), minMoves: 5 };

  const result = remixDraft(puzzle, 1_000);

  assertEquals(result.name, "Untitled");
});

test("remixDraft - is created at the time given", () => {
  const puzzle = { name: "Karla", createdAt: new Date(0), minMoves: 5 };

  const result = remixDraft(puzzle, 1_000);

  assertEquals(result.createdAt, new Date(1_000));
});

test("remixDraft - forgets the moves it was solved in", () => {
  const puzzle = { name: "Karla", createdAt: new Date(0), minMoves: 5 };

  const result = remixDraft(puzzle, 1_000);

  assertEquals(result.minMoves, 0);
});

test("remixDraft - keeps the rest of the puzzle", () => {
  const puzzle = {
    name: "Karla",
    createdAt: new Date(0),
    minMoves: 5,
    slug: "karla",
  };

  const result = remixDraft(puzzle, 1_000);

  assertEquals(result.slug, "karla");
});
