import { assert } from "@std/assert/assert";
import { assertEquals } from "@std/assert/equals";
import { test } from "bun:test";

import { getDanishNames } from "./names.ts";

test("the Danish name pool is non-empty and unique", () => {
  const names = getDanishNames();
  assert(names.length > 0);
  assertEquals(new Set(names).size, names.length, "names should be unique");
});
