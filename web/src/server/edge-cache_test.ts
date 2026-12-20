import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { edgeCacheKey } from "./edge-cache.ts";

test("edgeCacheKey() carries the name and the variant slot", () => {
  const result = edgeCacheKey("highscore-all", "any");

  assertEquals(result, "https://edge-cache.invalid/highscore-all:any");
});

test("edgeCacheKey() keeps a slug with odd characters in one segment", () => {
  const result = edgeCacheKey("solutions", "a/b c", "flash");

  assertEquals(result, "https://edge-cache.invalid/solutions:a%2Fb%20c:flash");
});
