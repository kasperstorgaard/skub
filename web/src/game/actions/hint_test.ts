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
  const result = getHintForm({ moves: "A1B2", cursor: null });

  assertEquals(result.get("moves"), "A1B2");
});

test("getHintForm carries the cursor", () => {
  const result = getHintForm({ moves: null, cursor: "2" });

  assertEquals(result.get("cursor"), "2");
});

test("getHintForm leaves out what isn't there", () => {
  const result = getHintForm({ moves: null, cursor: null });

  assertEquals([...result.keys()], []);
});

test("getHintPostHref posts to the puzzle's hint", () => {
  const result = getHintPostHref({ slug: "karla", flash: false });

  assertEquals(result, "/puzzles/karla/hint");
});

test("getHintPostHref keeps the Flash variant", () => {
  const result = getHintPostHref({ slug: "karla", flash: true });

  assertEquals(result, "/puzzles/karla/hint?variant=flash");
});

test("getHintHref opens the hint on the same board", () => {
  const result = getHintHref({
    slug: "karla",
    moves: "A1B2",
    cursor: "1",
    flash: true,
    client: false,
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
    client: false,
  });

  assertEquals(result, "/puzzles/karla?hint=1");
});

test("parseHint reads a client post", () => {
  const form = new FormData();
  form.set("client", "1");

  const result = parseHint("karla", form, new URL("https://skub.app/x"));

  assertEquals(result.client, true);
});

test("parseHint reads a post without the client field as no-JS", () => {
  const result = parseHint(
    "karla",
    new FormData(),
    new URL("https://skub.app/x"),
  );

  assertEquals(result.client, false);
});
