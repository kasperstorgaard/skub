// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { distinct, moveKeys, overlap, shared } from "./overlap.ts";

test("moveKeys() names a piece by where it started", () => {
  const board = { pieces: [{ x: 0, y: 0, type: "puck" as const }] };

  const result = moveKeys(board, [
    [
      { x: 0, y: 0 },
      { x: 7, y: 0 },
    ],
    [
      { x: 7, y: 0 },
      { x: 7, y: 7 },
    ],
  ]);

  assertEquals(result.landing, ["puck@0,0:7,0", "puck@0,0:7,7"]);
});

test("shared() counts a repeated key once per match", () => {
  const result = shared(["a", "a", "b"], ["a", "c"]);

  assertEquals(result, 1);
});

test("overlap() share divides by the solution's length", () => {
  const result = overlap(["a", "b", "c", "d"], [["a", "b"]], "share");

  assertEquals(result, 0.5);
});

test("overlap() cover divides by the reference's length", () => {
  const result = overlap(["a", "b", "c", "d"], [["a", "b"]], "cover");

  assertEquals(result, 1);
});

test("overlap() takes the closest reference", () => {
  const result = overlap(["a", "b"], [["c"], ["a", "b"]], "share");

  assertEquals(result, 1);
});

test("distinct() counts two optimal solutions sharing most moves once", () => {
  const result = distinct(
    [
      ["a", "b", "c"],
      ["a", "b", "d"],
    ],
    0.5,
    "cover",
  );

  assertEquals(result, [true, false]);
});

test("distinct() keeps a longer solution with little in common", () => {
  const result = distinct(
    [
      ["a", "b"],
      ["c", "d", "e", "f"],
    ],
    0.5,
    "cover",
  );

  assertEquals(result, [true, true]);
});

test("distinct() cover rejects a solution with wandering added", () => {
  const result = distinct(
    [
      ["a", "b"],
      ["a", "b", "c", "d"],
    ],
    0.6,
    "cover",
  );

  assertEquals(result, [true, false]);
});

test("distinct() share lets enough wandering through", () => {
  const result = distinct(
    [
      ["a", "b"],
      ["a", "b", "c", "d"],
    ],
    0.6,
    "share",
  );

  assertEquals(result, [true, true]);
});

test("distinct() ranks by length, not input order", () => {
  const result = distinct([["a", "b", "c"], ["a"]], 0.5, "cover");

  assertEquals(result, [false, true]);
});

test("distinct() matches a repeated key once per repeat", () => {
  const result = distinct(
    [
      ["a", "b"],
      ["a", "a"],
    ],
    0.5,
    "cover",
  );

  assertEquals(result, [true, true]);
});
