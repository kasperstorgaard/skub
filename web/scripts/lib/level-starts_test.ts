import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  addStarts,
  expectedStartKeys,
  findMissingKeys,
  findStartProblems,
} from "./level-starts.ts";

test("expectedStartKeys(): a 10-move puzzle calls for medium and easy", () => {
  const result = expectedStartKeys(10);

  assertEquals(result, ["mediumStart", "easyStart"]);
});

test("expectedStartKeys(): an 8-move puzzle calls for easy only", () => {
  const result = expectedStartKeys(8);

  assertEquals(result, ["easyStart"]);
});

test("expectedStartKeys(): a 6-move puzzle calls for none", () => {
  const result = expectedStartKeys(6);

  assertEquals(result, []);
});

test("findMissingKeys(): names the start that is not there", () => {
  const result = findMissingKeys(
    "---\nminMoves: 10\neasyStart: A1-B1\n---\n",
    10,
  );

  assertEquals(result, ["mediumStart"]);
});

test("addStarts(): adds the lines before the closing fence", () => {
  const result = addStarts("---\nminMoves: 8\n---\n\nbody\n", {
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
  });

  assertEquals(result, "---\nminMoves: 8\neasyStart: A1B1\n---\n\nbody\n");
});

test("addStarts(): leaves an existing start alone", () => {
  const markdown = "---\nminMoves: 8\neasyStart: C3-C4\n---\n\nbody\n";

  const result = addStarts(markdown, {
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
  });

  assertEquals(result, markdown);
});

test("findStartProblems(): reports a missing start", () => {
  const result = findStartProblems({ minMoves: 8 });

  assertEquals(result, ["missing easyStart"]);
});

test("findStartProblems(): reports an extra start", () => {
  const result = findStartProblems({
    minMoves: 6,
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
  });

  assertEquals(result, ["extra easyStart"]);
});

test("findStartProblems(): reports a start of the wrong length", () => {
  const result = findStartProblems({
    minMoves: 8,
    easyStart: [
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    ],
  });

  assertEquals(result, ["easyStart has 1 moves, wants 2"]);
});
