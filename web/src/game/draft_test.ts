import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { newPuzzleDraft, slugify } from "./draft.ts";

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
