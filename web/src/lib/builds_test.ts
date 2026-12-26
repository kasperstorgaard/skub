import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getCacheName, getUnusedCaches } from "./builds.ts";

test("getCacheName() names a cache after its build", () => {
  const result = getCacheName("a");

  assertEquals(result, "skub-a");
});

test("getUnusedCaches() drops a build no tab runs on", () => {
  const result = getUnusedCaches(["skub-a", "skub-b"], ["skub-b"], ["b"]);

  assertEquals(result, ["skub-a"]);
});

test("getUnusedCaches() keeps the build an open tab runs on", () => {
  const result = getUnusedCaches(["skub-a", "skub-b"], ["skub-b"], ["a"]);

  assertEquals(result, []);
});

test("getUnusedCaches() drops nothing while a tab's build is unknown", () => {
  const result = getUnusedCaches(["skub-a", "skub-b"], ["skub-b"], [undefined]);

  assertEquals(result, []);
});
