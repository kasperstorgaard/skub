import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { formatVerdict, listStarDifferences } from "./import-verdict.ts";

test("higher stars are off for a player without a login", () => {
  const stars = { lower: [], higher: ["p1"] };

  const result = listStarDifferences(stars, []);

  assertEquals(result, ["p1"]);
});

test("higher stars pass for a player with a login", () => {
  const stars = { lower: [], higher: ["p1"] };

  const result = listStarDifferences(stars, [{ playerId: "p1" }]);

  assertEquals(result, []);
});

test("lower stars are off even with a login", () => {
  const stars = { lower: ["p1"], higher: [] };

  const result = listStarDifferences(stars, [{ playerId: "p1" }]);

  assertEquals(result, ["p1"]);
});

test("ratings not sent yet are never called everything", () => {
  const outcome = { isOff: false, unsent: 7, leftOut: 2 };

  const result = formatVerdict(outcome);

  assertEquals(
    result,
    "What was sent arrived. Not sent yet: 7 ratings and messages.\nSolves left out, on puzzles the new app doesn't have: 2",
  );
});
