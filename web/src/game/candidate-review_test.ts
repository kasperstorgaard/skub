import { assertEquals } from "@std/assert/equals";
import { assertThrows } from "@std/assert/throws";
import { test } from "bun:test";

import {
  applyFeedback,
  parseRating,
  parseSolutionIndex,
  toggleRouteTag,
  versionNeighbours,
} from "./candidate-review.ts";

test("parseRating accepts a half step", () => {
  const result = parseRating("3.5");

  assertEquals(result, 3.5);
});

test("parseRating accepts the lowest rating", () => {
  const result = parseRating("0.5");

  assertEquals(result, 0.5);
});

test("parseRating rejects zero", () => {
  assertThrows(() => parseRating("0"), Error, "Invalid rating");
});

test("parseRating rejects a rating above five", () => {
  assertThrows(() => parseRating("5.5"), Error, "Invalid rating");
});

test("parseRating rejects a finer step", () => {
  assertThrows(() => parseRating("3.7"), Error, "Invalid rating");
});

test("parseRating rejects an empty value", () => {
  assertThrows(() => parseRating(""), Error, "Invalid rating");
});

test("parseRating rejects a word", () => {
  assertThrows(() => parseRating("great"), Error, "Invalid rating");
});

test("applyFeedback sets the rating and keeps the reasons", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["pretty"] },
    { rating: "4", toggle: null, note: "" },
  );

  assertEquals(result, { rating: 4, reasons: ["pretty"], note: undefined });
});

test("applyFeedback keeps the stored rating when only saving the note", () => {
  const result = applyFeedback(
    { rating: 2.5 },
    { rating: null, toggle: null, note: "Nice corner" },
  );

  assertEquals(result, { rating: 2.5, reasons: [], note: "Nice corner" });
});

test("applyFeedback keeps the stored note when the form has none", () => {
  const result = applyFeedback(
    { rating: 2, note: "Keep me" },
    { rating: null, toggle: "ugly", note: null },
  );

  assertEquals(result.note, "Keep me");
});

test("applyFeedback stores a multi-line note with plain newlines", () => {
  const result = applyFeedback(
    { rating: 2 },
    { rating: null, toggle: null, note: "One\r\nTwo" },
  );

  assertEquals(result.note, "One\nTwo");
});

test("applyFeedback clearing the rating clears reasons and note", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["ugly"], note: "No" },
    { rating: "", toggle: null, note: "No" },
  );

  assertEquals(result, { rating: undefined, reasons: [], note: undefined });
});

test("applyFeedback adds a reason", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["ugly"] },
    { rating: null, toggle: "clumped", note: "" },
  );

  assertEquals(result.reasons, ["ugly", "clumped"]);
});

test("applyFeedback removes a reason already set", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["ugly", "clumped"] },
    { rating: null, toggle: "ugly", note: "" },
  );

  assertEquals(result.reasons, ["clumped"]);
});

test("applyFeedback rejects an unknown reason", () => {
  assertThrows(
    () => applyFeedback({ rating: 2 }, { rating: null, toggle: "x", note: "" }),
    Error,
    "Invalid reason",
  );
});

test("toggleRouteTag adds a tag to a new route", () => {
  const result = toggleRouteTag({}, "A1B1", "unique");

  assertEquals(result, { A1B1: ["unique"] });
});

test("toggleRouteTag leaves other routes alone", () => {
  const result = toggleRouteTag(
    { solutionTags: { C1C2: ["boring"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, { C1C2: ["boring"], A1B1: ["unique"] });
});

test("toggleRouteTag removes a tag already set", () => {
  const result = toggleRouteTag(
    { solutionTags: { A1B1: ["unique", "boring"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, { A1B1: ["boring"] });
});

test("toggleRouteTag drops an emptied route", () => {
  const result = toggleRouteTag(
    { solutionTags: { A1B1: ["unique"], C1C2: ["boring"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, { C1C2: ["boring"] });
});

test("toggleRouteTag turns an empty map into undefined", () => {
  const result = toggleRouteTag(
    { solutionTags: { A1B1: ["unique"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, undefined);
});

test("toggleRouteTag rejects an unknown tag", () => {
  assertThrows(() => toggleRouteTag({}, "A1B1", "x"), Error, "Invalid tag");
});

test("parseSolutionIndex reads a route", () => {
  const result = parseSolutionIndex("2", 3);

  assertEquals(result, 2);
});

test("parseSolutionIndex is null when absent", () => {
  const result = parseSolutionIndex(null, 3);

  assertEquals(result, null);
});

test("parseSolutionIndex is null past the last route", () => {
  const result = parseSolutionIndex("3", 3);

  assertEquals(result, null);
});

test("parseSolutionIndex is null for a negative index", () => {
  const result = parseSolutionIndex("-1", 3);

  assertEquals(result, null);
});

test("parseSolutionIndex is null for a non-integer", () => {
  const result = parseSolutionIndex("1.5", 3);

  assertEquals(result, null);
});

test("versionNeighbours finds the previous version", () => {
  const result = versionNeighbours(["erik", "erik-b", "erik-c"], "erik-c");

  assertEquals(result.previous, "erik-b");
});

test("versionNeighbours finds the next version", () => {
  const result = versionNeighbours(["erik", "erik-b", "erik-c"], "erik-b");

  assertEquals(result.next, "erik-c");
});

test("versionNeighbours has no previous for the base", () => {
  const result = versionNeighbours(["erik", "erik-b"], "erik");

  assertEquals(result.previous, null);
});

test("versionNeighbours has no next for the last version", () => {
  const result = versionNeighbours(["erik", "erik-b"], "erik-b");

  assertEquals(result.next, null);
});

test("versionNeighbours ignores other families", () => {
  const result = versionNeighbours(["erik", "erik-b", "hans"], "erik-b");

  assertEquals(result.next, null);
});
