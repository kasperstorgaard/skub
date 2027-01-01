import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getRegion } from "./region.ts";

test("getRegion() puts a zone below UTC-2 in the Americas", () => {
  const result = getRegion("America/Sao_Paulo");

  assertEquals(result, "americas");
});

test("getRegion() puts UTC-2 in Europe and Africa", () => {
  const result = getRegion("America/Noronha");

  assertEquals(result, "europe_africa");
});

test("getRegion() puts UTC+4 in Europe and Africa", () => {
  const result = getRegion("Asia/Dubai");

  assertEquals(result, "europe_africa");
});

test("getRegion() puts a zone above UTC+4 in Asia and Oceania", () => {
  const result = getRegion("Asia/Kabul");

  assertEquals(result, "asia_oceania");
});

test("getRegion() places a zone by its January offset, not its summer one", () => {
  // UTC-3 in January, UTC-2 in summer
  const result = getRegion("America/Miquelon");

  assertEquals(result, "americas");
});

test("getRegion() has no region without a time zone", () => {
  const result = getRegion(undefined);

  assertEquals(result, undefined);
});
