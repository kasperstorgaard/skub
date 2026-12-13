import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getFlashLandingHref, parseFlash } from "./flash.ts";

test("parseFlash turns on for `on`", () => {
  const form = new FormData();
  form.set("flash", "on");

  const result = parseFlash("alice", form);

  assertEquals(result, { slug: "alice", on: true });
});

test("parseFlash turns off for anything else", () => {
  const form = new FormData();
  form.set("flash", "off");

  const result = parseFlash("alice", form);

  assertEquals(result, { slug: "alice", on: false });
});

test("getFlashLandingHref lands on a fresh Flash board when turned on", () => {
  const result = getFlashLandingHref({ slug: "alice", on: true });

  assertEquals(result, "/puzzles/alice?variant=flash");
});

test("getFlashLandingHref lands on the bare puzzle when turned off", () => {
  const result = getFlashLandingHref({ slug: "alice", on: false });

  assertEquals(result, "/puzzles/alice");
});
