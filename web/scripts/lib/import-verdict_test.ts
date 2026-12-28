import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  formatPlayers,
  formatVerdict,
  listStarDifferences,
} from "./import-verdict.ts";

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

test("the verdict repeats how many solves were left out", () => {
  const outcome = { isOff: false, leftOut: 2 };

  const result = formatVerdict(outcome);

  assertEquals(
    result,
    "Everything arrived.\nSolves left out, on puzzles the new app doesn't have: 2",
  );
});

test("player ids are printed cut short", () => {
  const ids = ["0123456789abcdef"];

  const result = formatPlayers(ids);

  assertEquals(result, "1; players: 1 (01234567)");
});
