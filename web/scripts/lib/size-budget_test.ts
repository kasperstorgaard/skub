import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { findUnresolvedVars, gzippedKb, isEntryCss } from "./size-budget.ts";

test("isEntryCss accepts the hashed entry stylesheet", () => {
  const result = isEntryCss("assets/_astro/index.DlDiAXv5.css");
  assertEquals(result, true);
});

test("isEntryCss accepts the stylesheet pages share through the layout", () => {
  const result = isEntryCss("assets/_astro/layout.0ChFwQzr.css");

  assertEquals(result, true);
});

test("isEntryCss accepts the shared stylesheet named for its URL import", () => {
  const result = isEntryCss("assets/_astro/styles.DJulBHRQ.css");
  assertEquals(result, true);
});

test("isEntryCss rejects a theme stylesheet", () => {
  const result = isEntryCss("assets/_astro/skub.DUdIhgHj.css");
  assertEquals(result, false);
});

test("isEntryCss rejects a theme whose name ends in index", () => {
  const result = isEntryCss("assets/_astro/reindex.DUdIhgHj.css");
  assertEquals(result, false);
});

test("gzippedKb shrinks repetitive text", () => {
  const result = gzippedKb("a".repeat(10240));
  assertEquals(result < 1, true);
});

test("findUnresolvedVars lists a var nothing declares", () => {
  const result = findUnresolvedVars("a{color:var(--nope)}", "");
  assertEquals(result, ["--nope"]);
});

test("findUnresolvedVars accepts a var declared in the css", () => {
  const result = findUnresolvedVars("a{--x:1;b:var(--x)}", "");
  assertEquals(result, []);
});

test("findUnresolvedVars accepts a var set from source", () => {
  const result = findUnresolvedVars(
    "a{b:var(--cell)}",
    'el.style.setProperty("--cell", 1)',
  );
  assertEquals(result, []);
});

test("findUnresolvedVars accepts an @property declaration", () => {
  const result = findUnresolvedVars(
    '@property --angle{syntax:"<angle>"}a{b:var(--angle)}',
    "",
  );
  assertEquals(result, []);
});

test("findUnresolvedVars treats a self-referencing var as undeclared", () => {
  const result = findUnresolvedVars("a{--x:var(--x);b:var(--x)}", "");
  assertEquals(result, ["--x"]);
});

test("findUnresolvedVars ignores a var with a fallback", () => {
  const result = findUnresolvedVars("a{b:var(--maybe, 1px)}", "");
  assertEquals(result, []);
});

test("findUnresolvedVars ignores private --_ vars", () => {
  const result = findUnresolvedVars("a{b:var(--_local)}", "");
  assertEquals(result, []);
});

test("findUnresolvedVars reports vars used in source", () => {
  const result = findUnresolvedVars("", "x = `var(--gone)`");
  assertEquals(result, ["--gone"]);
});
