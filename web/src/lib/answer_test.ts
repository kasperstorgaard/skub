import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { answer } from "#/lib/answer.ts";

test("resolves #/ and @std/assert", () => {
  assertEquals(answer, 42);
});
