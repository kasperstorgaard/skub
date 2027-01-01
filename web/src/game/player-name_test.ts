import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { parsePlayerName } from "./player-name.ts";

test("parsePlayerName removes line breaks", () => {
  const result = parsePlayerName("Ada\r\nFrom: eve\u2028x");

  assertEquals(result, "AdaFrom: evex");
});

test("parsePlayerName removes control characters", () => {
  const result = parsePlayerName("A\u0000d\u001Ba\u007F");

  assertEquals(result, "Ada");
});

test("parsePlayerName removes bidi controls", () => {
  const result = parsePlayerName("\u202EAda\u202C \u2066Bo\u2069\u200F");

  assertEquals(result, "Ada Bo");
});

test("parsePlayerName keeps international letters, marks and emoji", () => {
  const result = parsePlayerName("Søren Zoe\u0301 李 محمد 👩‍🚀");

  assertEquals(result, "Søren Zoe\u0301 李 محمد 👩‍🚀");
});

test("parsePlayerName trims after removing", () => {
  const result = parsePlayerName("\u202E  Ada  \n");

  assertEquals(result, "Ada");
});

test("parsePlayerName cuts to 30 characters", () => {
  const result = parsePlayerName("a".repeat(40));

  assertEquals(result, "a".repeat(30));
});
