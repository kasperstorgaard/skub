import { assertEquals } from "@std/assert";

import { isWriteRefused } from "./read-only.ts";

Deno.test("isWriteRefused - lets everything through when off", () => {
  const result = isWriteRefused("POST", "/profile", false);
  assertEquals(result, false);
});

Deno.test("isWriteRefused - lets a read through", () => {
  const result = isWriteRefused("GET", "/puzzles/boxy", true);
  assertEquals(result, false);
});

Deno.test("isWriteRefused - refuses saving a solve", () => {
  const result = isWriteRefused("POST", "/puzzles/boxy", true);
  assertEquals(result, true);
});

Deno.test("isWriteRefused - refuses the profile form", () => {
  const result = isWriteRefused("POST", "/profile", true);
  assertEquals(result, true);
});

Deno.test("isWriteRefused - lets a hint through", () => {
  const result = isWriteRefused("POST", "/puzzles/boxy/hint", true);
  assertEquals(result, false);
});

Deno.test("isWriteRefused - refuses a GET that writes a draft", () => {
  const result = isWriteRefused("GET", "/puzzles/build/reset", true);
  assertEquals(result, true);
});

Deno.test("isWriteRefused - lets the login callback through", () => {
  const result = isWriteRefused("GET", "/auth/callback", true);
  assertEquals(result, false);
});

Deno.test("isWriteRefused - lets the cookie consent through", () => {
  const result = isWriteRefused("POST", "/api/consent", true);
  assertEquals(result, false);
});
