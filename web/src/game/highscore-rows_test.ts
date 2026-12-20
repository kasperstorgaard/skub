import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getBreakdown,
  getRowName,
  placeAllTimeViewer,
  placeWeeklyRows,
} from "@/game/highscore-rows.ts";

test("getRowName keeps a name", () => {
  const result = getRowName("Ada", false);
  assertEquals(result, "Ada");
});

test("getRowName calls a nameless player Anonymous", () => {
  const result = getRowName(null, false);
  assertEquals(result, "Anonymous");
});

test("getRowName treats an empty name as none", () => {
  const result = getRowName("", false);
  assertEquals(result, "Anonymous");
});

test("getRowName calls a nameless viewer You", () => {
  const result = getRowName(null, true);
  assertEquals(result, "You");
});

test("placeWeeklyRows cuts the ranking to the limit", () => {
  const ranking = [{ playerId: "a" }, { playerId: "b" }, { playerId: "c" }];
  const result = placeWeeklyRows(ranking, "a", 2);
  assertEquals(result.rows, [{ playerId: "a" }, { playerId: "b" }]);
});

test("placeWeeklyRows has no viewer row inside the limit", () => {
  const ranking = [{ playerId: "a" }, { playerId: "b" }];
  const result = placeWeeklyRows(ranking, "b", 2);
  assertEquals(result.viewer, null);
});

test("placeWeeklyRows ranks a viewer past the limit", () => {
  const ranking = [{ playerId: "a" }, { playerId: "b" }, { playerId: "c" }];
  const result = placeWeeklyRows(ranking, "c", 2);
  assertEquals(result.viewer, { playerId: "c", rank: 3 });
});

test("placeWeeklyRows has no viewer row for someone off the ranking", () => {
  const ranking = [{ playerId: "a" }, { playerId: "b" }, { playerId: "c" }];
  const result = placeWeeklyRows(ranking, "z", 2);
  assertEquals(result.viewer, null);
});

test("placeAllTimeViewer returns an unlisted viewer with points", () => {
  const viewer = {
    playerId: "me",
    name: "Me",
    userScore: { solve: 2, perfect: 0, first: 0, flash: 0 },
  };
  const result = placeAllTimeViewer([{ playerId: "a" }], viewer, 100);
  assertEquals(result, viewer);
});

test("placeAllTimeViewer leaves out a viewer already listed", () => {
  const viewer = {
    playerId: "me",
    name: null,
    userScore: { solve: 2, perfect: 0, first: 0, flash: 0 },
  };
  const result = placeAllTimeViewer([{ playerId: "me" }], viewer, 100);
  assertEquals(result, null);
});

test("placeAllTimeViewer leaves out a viewer without points", () => {
  const viewer = {
    playerId: "me",
    name: null,
    userScore: { solve: 0, perfect: 0, first: 0, flash: 0 },
  };
  const result = placeAllTimeViewer([], viewer, 0);
  assertEquals(result, null);
});

test("getBreakdown folds Flash into Solved", () => {
  const result = getBreakdown({ solve: 3, perfect: 0, first: 0, flash: 2 });
  assertEquals(result, [{ label: "Solved", count: 5 }]);
});

test("getBreakdown lists the kinds in order and skips empty ones", () => {
  const result = getBreakdown({ solve: 4, perfect: 0, first: 1, flash: 0 });
  assertEquals(result, [
    { label: "Solved", count: 4 },
    { label: "Pioneer", count: 1 },
  ]);
});
