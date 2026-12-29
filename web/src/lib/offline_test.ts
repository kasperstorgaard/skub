import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  canLoadAhead,
  canOpenOffline,
  getDeviceText,
  getOfflineTarget,
  getPuzzleFileHref,
  getPuzzleSlug,
  needsConnection,
  needsConnectionToSend,
  pickNextSlug,
  isHintWaiting,
  listSolvedSlugs,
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

test("pickNextSlug() starts with the onboarding puzzles", () => {
  const result = pickNextSlug(
    {
      list: { onboarding: ["lars"], unsolved: ["a"], solved: {} },
      saved: ["/api/puzzles/a", "/api/puzzles/lars"],
      waiting: [],
    },
    { excluded: [], random: () => 0.9 },
  );

  assertEquals(result, "lars");
});

test("pickNextSlug() gives a random unsolved puzzle", () => {
  const result = pickNextSlug(
    {
      list: {
        onboarding: [],
        unsolved: ["a", "b"],
        solved: { c: { stars: [], pioneer: false } },
      },
      saved: ["/api/puzzles/a", "/api/puzzles/b", "/api/puzzles/c"],
      waiting: [],
    },
    { excluded: [], random: () => 0.9 },
  );

  assertEquals(result, "b");
});

test("pickNextSlug() passes over a puzzle whose file isn't saved", () => {
  const result = pickNextSlug(
    {
      list: { onboarding: [], unsolved: ["a", "b"], solved: {} },
      saved: ["/api/puzzles/b"],
      waiting: [],
    },
    { excluded: [], random: () => 0 },
  );

  assertEquals(result, "b");
});

test("pickNextSlug() passes over a puzzle whose solve is waiting", () => {
  const result = pickNextSlug(
    {
      list: { onboarding: [], unsolved: ["a", "b"], solved: {} },
      saved: ["/api/puzzles/a", "/api/puzzles/b"],
      waiting: ["a"],
    },
    { excluded: [], random: () => 0 },
  );

  assertEquals(result, "b");
});

test("pickNextSlug() gives a solved puzzle once none are unsolved", () => {
  const result = pickNextSlug(
    {
      list: {
        onboarding: [],
        unsolved: ["a"],
        solved: { b: { stars: [], pioneer: false } },
      },
      saved: ["/api/puzzles/a", "/api/puzzles/b"],
      waiting: ["a"],
    },
    { excluded: ["a"], random: () => 0 },
  );

  assertEquals(result, "b");
});

test("pickNextSlug() doesn't give an onboarding puzzle again once its solve is waiting", () => {
  const result = pickNextSlug(
    {
      list: {
        onboarding: ["lars"],
        unsolved: [],
        solved: { a: { stars: [], pioneer: false } },
      },
      saved: ["/api/puzzles/lars", "/api/puzzles/a"],
      waiting: ["lars"],
    },
    { excluded: [], random: () => 0 },
  );

  assertEquals(result, "a");
});

test("pickNextSlug() skips onboarding once another puzzle's solve is waiting", () => {
  const result = pickNextSlug(
    {
      list: { onboarding: ["lars"], unsolved: ["a", "b"], solved: {} },
      saved: ["/api/puzzles/lars", "/api/puzzles/a", "/api/puzzles/b"],
      waiting: ["a"],
    },
    { excluded: [], random: () => 0 },
  );

  assertEquals(result, "b");
});

test("pickNextSlug() finds none when every saved puzzle is excluded", () => {
  const result = pickNextSlug(
    {
      list: { onboarding: [], unsolved: ["a"], solved: {} },
      saved: ["/api/puzzles/a"],
      waiting: [],
    },
    { excluded: ["a"] },
  );

  assertEquals(result, undefined);
});

test("getDeviceText() counts the saved puzzles, and a waiting solve as solved", () => {
  const result = getDeviceText({
    list: {
      onboarding: [],
      unsolved: ["a", "b", "c"],
      solved: { d: { stars: [], pioneer: false } },
    },
    saved: ["/api/puzzles/a", "/api/puzzles/b", "/api/puzzles/d"],
    waiting: ["a"],
  });

  assertEquals(result, "3 puzzles on this device, 2 solved.");
});

test("getDeviceText() speaks of one puzzle", () => {
  const result = getDeviceText({
    list: { onboarding: [], unsolved: ["a"], solved: {} },
    saved: ["/api/puzzles/a"],
    waiting: [],
  });

  assertEquals(result, "1 puzzle on this device, 0 solved.");
});

test("canOpenOffline() opens a puzzle whose file is saved", () => {
  const result = canOpenOffline("/puzzles/a", ["/api/puzzles/a"]);

  assertEquals(result, true);
});

test("canOpenOffline() opens Home once its copy is stored", () => {
  const result = canOpenOffline("/", ["/?offline"]);

  assertEquals(result, true);
});

test("canOpenOffline() shuts Home without its copy", () => {
  const result = canOpenOffline("/", ["/api/puzzles/a"]);

  assertEquals(result, false);
});

test("canOpenOffline() shuts a puzzle whose file isn't saved", () => {
  const result = canOpenOffline("/puzzles/a", ["/api/puzzles/b"]);

  assertEquals(result, false);
});

test("canOpenOffline() shuts a page that isn't a puzzle", () => {
  const result = canOpenOffline("/highscore", ["/api/puzzles/a"]);

  assertEquals(result, false);
});

test("needsConnection() holds back a link to a page that isn't kept", () => {
  const result = needsConnection(
    "https://skub.app/highscore",
    "https://skub.app/",
    [],
  );

  assertEquals(result, true);
});

test("needsConnection() holds back a tab of this same page", () => {
  const result = needsConnection(
    "https://skub.app/highscore?period=all",
    "https://skub.app/highscore",
    [],
  );

  assertEquals(result, true);
});

test("needsConnection() lets through an anchor on this same page", () => {
  const result = needsConnection(
    "https://skub.app/puzzles?date=2026-12-01#2026-12-01",
    "https://skub.app/puzzles?date=2026-12-01",
    [],
  );

  assertEquals(result, false);
});

test("needsConnection() lets through a link to a saved puzzle", () => {
  const result = needsConnection(
    "https://skub.app/puzzles/a",
    "https://skub.app/",
    ["/api/puzzles/a"],
  );

  assertEquals(result, false);
});

test("needsConnection() holds back the level picker of a saved puzzle", () => {
  const result = needsConnection(
    "https://skub.app/puzzles/a?dialog=level",
    "https://skub.app/puzzles/a",
    ["/api/puzzles/a"],
  );

  assertEquals(result, true);
});

test("needsConnection() holds back the feedback dialog of a saved puzzle", () => {
  const result = needsConnection(
    "https://skub.app/puzzles/a?dialog=feedback",
    "https://skub.app/puzzles/a",
    ["/api/puzzles/a"],
  );

  assertEquals(result, true);
});

test("needsConnection() leaves a link to another site alone", () => {
  const result = needsConnection(
    "https://example.com/a",
    "https://skub.app/",
    [],
  );

  assertEquals(result, false);
});

test("needsConnectionToSend() holds back a post to this site", () => {
  const result = needsConnectionToSend(
    { method: "POST", action: "/api/consent" },
    "https://skub.app/",
  );

  assertEquals(result, true);
});

test("needsConnectionToSend() lets through a form that closes a dialog", () => {
  const result = needsConnectionToSend(
    { method: "dialog", action: null },
    "https://skub.app/",
  );

  assertEquals(result, false);
});

test("needsConnectionToSend() leaves a post to another site alone", () => {
  const result = needsConnectionToSend(
    { method: "post", action: "https://example.com/a" },
    "https://skub.app/",
  );

  assertEquals(result, false);
});

test("getOfflineTarget() is the address the offline page stood in for", () => {
  const result = getOfflineTarget("https://skub.app/highscore?period=all");

  assertEquals(result, "/highscore?period=all");
});

test("getOfflineTarget() is the return of a form that couldn't be sent", () => {
  const result = getOfflineTarget(
    "https://skub.app/offline?return=https%3A%2F%2Fskub.app%2Fprofile",
  );

  assertEquals(result, "/profile");
});

test("getOfflineTarget() keeps to this site", () => {
  const result = getOfflineTarget(
    "https://skub.app/offline?return=https%3A%2F%2Fexample.com%2Fa",
  );

  assertEquals(result, "/");
});

test("getOfflineTarget() keeps to this site when the address itself starts with a host", () => {
  const result = getOfflineTarget("https://skub.app//example.com/a");

  assertEquals(result, "/");
});

test("getOfflineTarget() is Home for the offline page's own address", () => {
  const result = getOfflineTarget("https://skub.app/offline");

  assertEquals(result, "/");
});

test("listSolvedSlugs() names the puzzles solved, not those with a hint used", () => {
  const result = listSolvedSlugs([
    { action: "/puzzles/karla/hint?level=easy" },
    { action: "/puzzles/alba?level=easy" },
  ]);

  assertEquals(result, ["alba"]);
});

test("isHintWaiting() finds the puzzle's hint at any level", () => {
  const result = isHintWaiting(
    [{ action: "/puzzles/karla/hint?level=easy" }],
    "karla",
  );

  assertEquals(result, true);
});

test("isHintWaiting() is false with only a solve waiting", () => {
  const result = isHintWaiting(
    [{ action: "/puzzles/karla?level=easy" }],
    "karla",
  );

  assertEquals(result, false);
});

test("canLoadAhead() lets a puzzle's page load ahead", () => {
  const result = canLoadAhead("/puzzles/karla");

  assertEquals(result, true);
});

test("canLoadAhead() lets Home load ahead", () => {
  const result = canLoadAhead("/");

  assertEquals(result, true);
});

test("canLoadAhead() waits for a link that resets the draft to be followed", () => {
  const result = canLoadAhead("/puzzles/build/reset");

  assertEquals(result, false);
});

test("canLoadAhead() waits for logout to be followed", () => {
  const result = canLoadAhead("/auth/logout");

  assertEquals(result, false);
});
