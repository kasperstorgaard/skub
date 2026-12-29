import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getOldLinkHref, getOldSolutionsHref } from "./old-link.ts";

test("moves with no level land on the authored level, kept", () => {
  const result = getOldLinkHref(
    new URL("https://skub.app/puzzles/x?moves=A1A8&cursor=0"),
    { minMoves: 8 },
  );

  assertEquals(
    result,
    "https://skub.app/puzzles/x?moves=A1A8&cursor=0&level=medium",
  );
});

test("a Flash link lands on the authored level, without its moves", () => {
  const result = getOldLinkHref(
    new URL(
      "https://skub.app/puzzles/x?variant=flash&moves=A1A8&cursor=1&closed=1",
    ),
    { minMoves: 8 },
  );

  assertEquals(result, "https://skub.app/puzzles/x?level=medium");
});

test("moves with a level need no redirect", () => {
  const result = getOldLinkHref(
    new URL("https://skub.app/puzzles/x?level=easy&moves=A1A8"),
    { minMoves: 8 },
  );

  assertEquals(result, null);
});

test("a bare URL needs no redirect", () => {
  const result = getOldLinkHref(new URL("https://skub.app/puzzles/x"), {
    minMoves: 8,
  });

  assertEquals(result, null);
});

test("an old Flash tab link to the solutions goes to the level's tab", () => {
  const result = getOldSolutionsHref(
    new URL("https://skub.app/puzzles/karla/solutions?variant=flash"),
    "easy",
  );

  assertEquals(result, "https://skub.app/puzzles/karla/solutions?level=easy");
});

test("a solutions link without the Flash tab needs no redirect", () => {
  const result = getOldSolutionsHref(
    new URL("https://skub.app/puzzles/karla/solutions?level=hard"),
    "easy",
  );

  assertEquals(result, null);
});
