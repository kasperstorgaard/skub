import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getOldLinkHref } from "./old-link.ts";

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
