import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { parseLevelPick } from "./level.ts";

test("parseLevelPick turns hard mode on for a checked box with Hard picked", () => {
  const form = new FormData();
  form.set("level", "hard");
  form.set("hard_mode", "on");

  const result = parseLevelPick(form);

  assertEquals(result, { level: "hard", hardMode: true });
});

test("parseLevelPick leaves hard mode off with the box unchecked", () => {
  const form = new FormData();
  form.set("level", "hard");

  const result = parseLevelPick(form);

  assertEquals(result, { level: "hard", hardMode: false });
});

test("parseLevelPick ignores the box on a lower pick", () => {
  const form = new FormData();
  form.set("level", "easy");
  form.set("hard_mode", "on");

  const result = parseLevelPick(form);

  assertEquals(result, { level: "easy", hardMode: false });
});
