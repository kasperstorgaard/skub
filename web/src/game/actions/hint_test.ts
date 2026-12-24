import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getHintForm,
  getHintHref,
  getHintPostHref,
  parseHint,
} from "./hint.ts";

test("parseHint reads the moves", () => {
  const form = new FormData();
  form.set("moves", "A1B2");

  const result = parseHint("karla", form, new URL("https://skub.app/x"));

  assertEquals(result.moves, "A1B2");
});

test("parseHint reads the cursor", () => {
  const form = new FormData();
  form.set("cursor", "2");

  const result = parseHint("karla", form, new URL("https://skub.app/x"));

  assertEquals(result.cursor, "2");
});

test("parseHint has no moves or cursor on a bare form", () => {
  const result = parseHint(
    "karla",
    new FormData(),
    new URL("https://skub.app/x"),
  );

  assertEquals([result.moves, result.cursor], [null, null]);
});

test("parseHint reads the variant from the URL", () => {
  const result = parseHint(
    "karla",
    new FormData(),
    new URL("https://skub.app/x?variant=flash"),
  );

  assertEquals(result.flash, true);
});

test("parseHint is Regular without ?variant=flash", () => {
  const result = parseHint(
    "karla",
    new FormData(),
    new URL("https://skub.app/x"),
  );

  assertEquals(result.flash, false);
});

test("getHintForm carries the moves", () => {
  const result = getHintForm({ moves: "A1B2", cursor: null, hint: null });

  assertEquals(result.get("moves"), "A1B2");
});

test("getHintForm carries the cursor", () => {
  const result = getHintForm({ moves: null, cursor: "2", hint: null });

  assertEquals(result.get("cursor"), "2");
});

test("getHintForm leaves out what isn't there", () => {
  const result = getHintForm({ moves: null, cursor: null, hint: null });

  assertEquals([...result.keys()], []);
});

test("getHintPostHref posts to the puzzle's hint", () => {
  const result = getHintPostHref({ slug: "karla", flash: false, level: null });

  assertEquals(result, "/puzzles/karla/hint");
});

test("getHintPostHref keeps the Flash variant", () => {
  const result = getHintPostHref({ slug: "karla", flash: true, level: null });

  assertEquals(result, "/puzzles/karla/hint?variant=flash");
});

test("getHintHref opens the hint on the same board", () => {
  const result = getHintHref({
    slug: "karla",
    moves: "A1B2",
    cursor: "1",
    flash: true,
    level: null,
    hint: null,
  });

  assertEquals(
    result,
    "/puzzles/karla?moves=A1B2&cursor=1&variant=flash&hint=1",
  );
});

test("getHintHref on a fresh board is just the hint", () => {
  const result = getHintHref({
    slug: "karla",
    moves: null,
    cursor: null,
    flash: false,
    level: null,
    hint: null,
  });

  assertEquals(result, "/puzzles/karla?hint=1");
});

test("parseHint reads a posted hint", () => {
  const form = new FormData();
  form.set("hint_move", "A1D1");
  form.set("hint_left", "3");

  const result = parseHint("karla", form, new URL("https://skub.app/x"));

  assertEquals(result.hint, { move: "A1D1", left: "3" });
});

test("parseHint has no hint on a post without a move", () => {
  const result = parseHint(
    "karla",
    new FormData(),
    new URL("https://skub.app/x"),
  );

  assertEquals(result.hint, null);
});

test("getHintForm carries the hint", () => {
  const result = getHintForm({
    moves: null,
    cursor: null,
    hint: { move: "A1D1", left: "3" },
  });

  assertEquals(
    [result.get("hint_move"), result.get("hint_left")],
    ["A1D1", "3"],
  );
});

test("getHintHref carries a posted hint", () => {
  const result = getHintHref({
    slug: "karla",
    moves: null,
    cursor: null,
    flash: false,
    level: null,
    hint: { move: "A1D1", left: "3" },
  });

  assertEquals(result, "/puzzles/karla?hint=1&hint_move=A1D1&hint_left=3");
});

test("getHintPostHref keeps the level", () => {
  const result = getHintPostHref({
    slug: "karla",
    flash: false,
    level: "easy",
  });

  assertEquals(result, "/puzzles/karla/hint?level=easy");
});

test("getHintHref keeps the level", () => {
  const result = getHintHref({
    slug: "karla",
    moves: null,
    cursor: null,
    flash: false,
    level: "medium",
    hint: null,
  });

  assertEquals(result, "/puzzles/karla?level=medium&hint=1");
});

test("parseHint reads the level from the URL", () => {
  const result = parseHint(
    "karla",
    new FormData(),
    new URL("http://x/p?level=easy"),
  );

  assertEquals(result.level, "easy");
});
