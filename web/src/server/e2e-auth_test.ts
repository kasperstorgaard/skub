import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { isE2eAuthorized } from "#/server/e2e-auth.ts";

test("the matching secret is authorized", () => {
  const request = new Request("https://x.test", {
    headers: { "x-e2e-secret": "s" },
  });
  const result = isE2eAuthorized("s", request);
  assertEquals(result, true);
});

test("a wrong secret is refused", () => {
  const request = new Request("https://x.test", {
    headers: { "x-e2e-secret": "nope" },
  });
  const result = isE2eAuthorized("s", request);
  assertEquals(result, false);
});

test("a missing header is refused", () => {
  const result = isE2eAuthorized("s", new Request("https://x.test"));
  assertEquals(result, false);
});

test("an unset secret refuses even an empty header", () => {
  const request = new Request("https://x.test", {
    headers: { "x-e2e-secret": "" },
  });
  const result = isE2eAuthorized(undefined, request);
  assertEquals(result, false);
});
