import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getFlashLandingHref, parseFlash } from "./flash.ts";

test("parseFlash turns on for `on`", () => {
  const form = new FormData();
  form.set("flash", "on");

  const result = parseFlash("alice", form);

  assertEquals(result, {
    slug: "alice",
    on: true,
    notNow: false,
    search: "",
  });
});

test("parseFlash turns off for anything else", () => {
  const form = new FormData();
  form.set("flash", "off");

  const result = parseFlash("alice", form);

  assertEquals(result, {
    slug: "alice",
    on: false,
    notNow: false,
    search: "",
  });
});

test("getFlashLandingHref lands on Flash's level when turned on", () => {
  const result = getFlashLandingHref({
    slug: "alice",
    on: true,
    level: "medium",
  });

  assertEquals(result, "/puzzles/alice?level=medium");
});

test("getFlashLandingHref lands on the bare puzzle when it has no Flash level", () => {
  const result = getFlashLandingHref({ slug: "alice", on: true });

  assertEquals(result, "/puzzles/alice");
});

test("getFlashLandingHref lands on the bare puzzle when turned off", () => {
  const result = getFlashLandingHref({ slug: "alice", on: false });

  assertEquals(result, "/puzzles/alice");
});

test("parseFlash reads Not now with the board it came from", () => {
  const form = new FormData();
  form.set("answer", "not-now");
  form.set("search", "?moves=abc&flash=1");

  const result = parseFlash("alice", form);

  assertEquals(result, {
    slug: "alice",
    on: false,
    notNow: true,
    search: "?moves=abc&flash=1",
  });
});

test("getFlashLandingHref returns Not now to the board without the dialog", () => {
  const result = getFlashLandingHref({
    slug: "alice",
    on: false,
    notNow: true,
    search: "?moves=abc&variant=flash&flash=1",
  });

  assertEquals(result, "/puzzles/alice?moves=abc&variant=flash");
});

test("getFlashLandingHref returns Not now to the bare puzzle when the dialog was all there was", () => {
  const result = getFlashLandingHref({
    slug: "alice",
    on: false,
    notNow: true,
    search: "?flash=1",
  });

  assertEquals(result, "/puzzles/alice");
});

test("parseFlash keeps Flash off for Not now, though the form carries `on`", () => {
  const form = new FormData();
  form.set("flash", "on");
  form.set("answer", "not-now");

  const result = parseFlash("alice", form);

  assertEquals(result.on, false);
});
