import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getFeedbackSentProperties,
  getPuzzleSubmittedProperties,
} from "@/server/sent-events.ts";

test("feedback about a puzzle carries its slug and minimum", () => {
  const result = getFeedbackSentProperties(
    { source: "prompted", message: "" },
    { slug: "s", minMoves: 7 },
    undefined,
  );
  assertEquals([result.puzzle_slug, result.puzzle_min_moves], ["s", 7]);
});

test("feedback about the game has no puzzle", () => {
  const result = getFeedbackSentProperties(
    { source: "panel", message: "hi" },
    null,
    undefined,
  );
  assertEquals(
    [result.puzzle_slug, result.puzzle_min_moves],
    [undefined, undefined],
  );
});

test("a rating's answers are sent as they are", () => {
  const result = getFeedbackSentProperties(
    {
      source: "prompted",
      message: "",
      rating: { difficulty: "easy", liked: false },
    },
    { slug: "s", minMoves: 7 },
    undefined,
  );
  assertEquals(
    [result.rating_difficulty, result.rating_liked],
    ["easy", false],
  );
});

test("an empty message is not sent", () => {
  const result = getFeedbackSentProperties(
    { source: "prompted", message: "" },
    { slug: "s", minMoves: 7 },
    undefined,
  );
  assertEquals(result.feedback_message, undefined);
});

test("the reply address is only a flag", () => {
  const result = getFeedbackSentProperties(
    { source: "panel", message: "hi" },
    null,
    "a@b.c",
  );
  assertEquals(result.has_reply_to, true);
});

test("a submission without a reply address or message has neither flag", () => {
  const result = getPuzzleSubmittedProperties({ minMoves: 9 }, {});
  assertEquals([result.has_reply_to, result.has_message], [false, false]);
});

test("a submission with a message flags it and carries the minimum", () => {
  const result = getPuzzleSubmittedProperties(
    { minMoves: 9 },
    { replyTo: "a@b.c", message: "m" },
  );
  assertEquals(result, {
    puzzle_min_moves: 9,
    has_reply_to: true,
    has_message: true,
  });
});
