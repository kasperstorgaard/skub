import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { parseLevelPick } from "./level.ts";

test("parseLevelPick reads the picked level", () => {
  const form = new FormData();
  form.set("level", "easy");

  const result = parseLevelPick(form);

  assertEquals(result, "easy");
});
