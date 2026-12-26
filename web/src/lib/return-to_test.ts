import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getReturnTo } from "./return-to.ts";

const ORIGIN = "https://skub.app";

test("getReturnTo - keeps a same-origin path with query and hash", () => {
  assertEquals(
    getReturnTo("/puzzles?date=2026-10-09#top", ORIGIN),
    "/puzzles?date=2026-10-09#top",
  );
});

test("getReturnTo - defaults to the root when absent", () => {
  assertEquals(getReturnTo(null, ORIGIN), "/");
});

test("getReturnTo - rejects a protocol-relative host", () => {
  assertEquals(getReturnTo("//evil.example/profile", ORIGIN), "/");
});

test("getReturnTo - rejects a backslash-escaped host", () => {
  assertEquals(getReturnTo("/\\evil.example/profile", ORIGIN), "/");
});

test("getReturnTo - rejects a path that resolves to a protocol-relative host", () => {
  const result = getReturnTo("/.//evil.example/profile", ORIGIN);

  assertEquals(result, "/");
});

test("getReturnTo - rejects an absolute URL on another origin", () => {
  assertEquals(getReturnTo("https://evil.example/profile", ORIGIN), "/");
});

test("getReturnTo - rejects a non-http scheme", () => {
  assertEquals(getReturnTo("javascript:alert(1)", ORIGIN), "/");
});

test("getReturnTo - accepts an absolute URL on the same origin", () => {
  assertEquals(getReturnTo("https://skub.app/profile", ORIGIN), "/profile");
});

test("getReturnTo - resolves a bare relative path against the origin", () => {
  assertEquals(getReturnTo("profile", ORIGIN), "/profile");
});
