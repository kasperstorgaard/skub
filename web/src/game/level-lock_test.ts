import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getLockHref } from "@/game/level-lock.ts";

test("getLockHref() sends a bare URL to the lock's level", () => {
  const result = getLockHref(
    { search: "" },
    {
      slug: "alice",
      minMoves: 9,
      easyStart: [
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      ],
    },
    "easy",
  );

  assertEquals(result, "/puzzles/alice?level=easy");
});

test("getLockHref() sends a lock the puzzle lacks to the authored level", () => {
  const result = getLockHref(
    { search: "" },
    { slug: "alice", minMoves: 6 },
    "hard",
  );

  assertEquals(result, "/puzzles/alice?level=easy");
});

test("getLockHref() leaves a URL with params alone", () => {
  const result = getLockHref(
    { search: "?hint=1" },
    { slug: "alice", minMoves: 6 },
    "easy",
  );

  assertEquals(result, null);
});

test("getLockHref() leaves an unlocked URL alone", () => {
  const result = getLockHref(
    { search: "" },
    { slug: "alice", minMoves: 6 },
    null,
  );

  assertEquals(result, null);
});
