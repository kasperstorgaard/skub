import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { parseProfile } from "./profile.ts";

test("parseProfile trims the name", () => {
  const form = new FormData();
  form.set("name", "  Ada  ");

  const result = parseProfile(form);

  assertEquals(result, { name: "Ada" });
});

test("parseProfile cuts the name to 30 characters", () => {
  const form = new FormData();
  form.set("name", "a".repeat(40));

  const result = parseProfile(form);

  assertEquals(result, { name: "a".repeat(30) });
});

test("parseProfile drops a blank name", () => {
  const form = new FormData();
  form.set("name", "   ");

  const result = parseProfile(form);

  assertEquals(result, {});
});

test("parseProfile reads the theme", () => {
  const form = new FormData();
  form.set("theme", "dracula");

  const result = parseProfile(form);

  assertEquals(result, { theme: "dracula" });
});

test("parseProfile turns hard mode on", () => {
  const form = new FormData();
  form.set("hard_mode", "on");

  const result = parseProfile(form);

  assertEquals(result, { hardMode: true });
});

test("parseProfile turns hard mode off", () => {
  const form = new FormData();
  form.set("hard_mode", "off");

  const result = parseProfile(form);

  assertEquals(result, { hardMode: false });
});
