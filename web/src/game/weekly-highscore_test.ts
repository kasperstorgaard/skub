import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { mergeWeeklyHighscore } from "./weekly-highscore.ts";

test("mergeWeeklyHighscore() ranks players by their stars across days", () => {
  const result = mergeWeeklyHighscore([
    [
      { playerId: "a", name: "Ann", stars: ["solve"] },
      { playerId: "b", name: "Bo", stars: ["solve", "perfect"] },
    ],
    [{ playerId: "a", name: "Ann", stars: ["solve", "perfect", "first"] }],
  ]);

  assertEquals(
    result.map((entry) => entry.userId),
    ["a", "b"],
  );
});

test("mergeWeeklyHighscore() sums each kind over the days", () => {
  const result = mergeWeeklyHighscore([
    [{ playerId: "a", name: "Ann", stars: ["solve", "first"] }],
    [{ playerId: "a", name: "Ann", stars: ["flash"] }],
  ]);

  assertEquals(result[0].userScore, {
    solve: 1,
    perfect: 0,
    first: 1,
    flash: 1,
  });
});

test("mergeWeeklyHighscore() names a player by their latest day", () => {
  const result = mergeWeeklyHighscore([
    [{ playerId: "a", name: "Old", stars: ["solve"] }],
    [{ playerId: "a", name: "New", stars: ["solve"] }],
  ]);

  assertEquals(result[0].name, "New");
});

test("mergeWeeklyHighscore() is empty for a week without solves", () => {
  const result = mergeWeeklyHighscore([[], []]);

  assertEquals(result, []);
});
