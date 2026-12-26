import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  canOpenOffline,
  getOfflineTarget,
  getPuzzleFileHref,
  getPuzzleSlug,
  pickNextSlug,
} from "./offline.ts";

test("getPuzzleFileHref() names a puzzle's file", () => {
  const result = getPuzzleFileHref("a");

  assertEquals(result, "/api/puzzles/a");
});

test("getPuzzleSlug() reads the slug off a puzzle page's path", () => {
  const result = getPuzzleSlug("/puzzles/a");

  assertEquals(result, "a");
});

test("getPuzzleSlug() finds no slug in the path of a puzzle's solutions", () => {
  const result = getPuzzleSlug("/puzzles/a/solutions");

  assertEquals(result, undefined);
});

test("pickNextSlug() takes the first listed puzzle", () => {
  const result = pickNextSlug(["a", "b"], {
    saved: ["/api/puzzles/b", "/api/puzzles/a"],
    excluded: [],
  });

  assertEquals(result, "a");
});

test("pickNextSlug() passes over a puzzle whose file isn't saved", () => {
  const result = pickNextSlug(["a", "b"], {
    saved: ["/api/puzzles/b"],
    excluded: [],
  });

  assertEquals(result, "b");
});

test("pickNextSlug() passes over an excluded puzzle", () => {
  const result = pickNextSlug(["a", "b"], {
    saved: ["/api/puzzles/a", "/api/puzzles/b"],
    excluded: ["a"],
  });

  assertEquals(result, "b");
});

test("pickNextSlug() finds none when every saved puzzle is excluded", () => {
  const result = pickNextSlug(["a"], {
    saved: ["/api/puzzles/a"],
    excluded: ["a"],
  });

  assertEquals(result, undefined);
});

test("canOpenOffline() opens a puzzle whose file is saved", () => {
  const result = canOpenOffline("/puzzles/a", ["/api/puzzles/a"]);

  assertEquals(result, true);
});

test("canOpenOffline() shuts a puzzle whose file isn't saved", () => {
  const result = canOpenOffline("/puzzles/a", ["/api/puzzles/b"]);

  assertEquals(result, false);
});

test("canOpenOffline() shuts a page that isn't a puzzle", () => {
  const result = canOpenOffline("/highscore", ["/api/puzzles/a"]);

  assertEquals(result, false);
});

test("getOfflineTarget() is the address offline Home stood in for", () => {
  const result = getOfflineTarget("https://skub.app/highscore?period=all");

  assertEquals(result, "/highscore?period=all");
});

test("getOfflineTarget() is the return of a form that couldn't be sent", () => {
  const result = getOfflineTarget(
    "https://skub.app/?offline&return=https%3A%2F%2Fskub.app%2Fprofile",
  );

  assertEquals(result, "/profile");
});

test("getOfflineTarget() keeps to this site", () => {
  const result = getOfflineTarget(
    "https://skub.app/?offline&return=https%3A%2F%2Fexample.com%2Fa",
  );

  assertEquals(result, undefined);
});

test("getOfflineTarget() keeps to this site when the address itself starts with a host", () => {
  const result = getOfflineTarget("https://skub.app//example.com/a");

  assertEquals(result, undefined);
});

test("getOfflineTarget() is nothing for Home itself", () => {
  const result = getOfflineTarget("https://skub.app/?offline");

  assertEquals(result, undefined);
});
