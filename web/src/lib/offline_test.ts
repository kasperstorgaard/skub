import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getPuzzleFileHref, getPuzzleSlug } from "./offline.ts";

test("getPuzzleFileHref() names a puzzle's file", () => {
  const result = getPuzzleFileHref("a");

  assertEquals(result, "/api/puzzles/a");
});

test("getPuzzleSlug() reads the slug off a puzzle page's path", () => {
  const result = getPuzzleSlug("/puzzles/a");

  assertEquals(result, "a");
});

test("getPuzzleSlug() finds no slug in the path of a puzzle's solutions", () => {
  const result = getPuzzleSlug("/puzzles/a/solutions");

  assertEquals(result, undefined);
});
