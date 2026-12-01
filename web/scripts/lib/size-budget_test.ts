import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { findUnresolvedVars, gzippedKb, isEntryCss } from "./size-budget.ts";

test("isEntryCss accepts the hashed entry stylesheet", () => {
  assertEquals(isEntryCss("assets/_astro/index.DlDiAXv5.css"), true);
});

test("isEntryCss rejects a theme stylesheet", () => {
  assertEquals(isEntryCss("assets/_astro/skub.DUdIhgHj.css"), false);
});

test("isEntryCss rejects a theme whose name ends in index", () => {
  assertEquals(isEntryCss("assets/_astro/reindex.DUdIhgHj.css"), false);
});

test("gzippedKb shrinks repetitive text", () => {
  assertEquals(gzippedKb("a".repeat(10240)) < 1, true);
});

test("findUnresolvedVars lists a var nothing declares", () => {
  assertEquals(findUnresolvedVars("a{color:var(--nope)}", ""), ["--nope"]);
});

test("findUnresolvedVars accepts a var declared in the css", () => {
  assertEquals(findUnresolvedVars("a{--x:1;b:var(--x)}", ""), []);
});

test("findUnresolvedVars accepts a var set from source", () => {
  assertEquals(
    findUnresolvedVars("a{b:var(--cell)}", 'el.style.setProperty("--cell", 1)'),
    [],
  );
});

test("findUnresolvedVars accepts an @property declaration", () => {
  assertEquals(
    findUnresolvedVars(
      '@property --angle{syntax:"<angle>"}a{b:var(--angle)}',
      "",
    ),
    [],
  );
});

test("findUnresolvedVars treats a self-referencing var as undeclared", () => {
  assertEquals(findUnresolvedVars("a{--x:var(--x);b:var(--x)}", ""), ["--x"]);
});

test("findUnresolvedVars ignores a var with a fallback", () => {
  assertEquals(findUnresolvedVars("a{b:var(--maybe, 1px)}", ""), []);
});

test("findUnresolvedVars ignores private --_ vars", () => {
  assertEquals(findUnresolvedVars("a{b:var(--_local)}", ""), []);
});

test("findUnresolvedVars reports vars used in source", () => {
  assertEquals(findUnresolvedVars("", "x = `var(--gone)`"), ["--gone"]);
});
