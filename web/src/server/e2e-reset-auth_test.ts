import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { canReset } from "#/server/e2e-reset-auth.ts";

test("a preview with the matching secret may reset", () => {
  const result = canReset({ appEnvironment: "preview", e2eSecret: "s" }, "s");
  assertEquals(result, true);
});

test("a wrong secret is refused", () => {
  const result = canReset({ appEnvironment: "preview", e2eSecret: "s" }, "x");
  assertEquals(result, false);
});

test("a missing header is refused", () => {
  const result = canReset({ appEnvironment: "preview", e2eSecret: "s" }, null);
  assertEquals(result, false);
});

test("a preview without a secret is refused", () => {
  const result = canReset(
    { appEnvironment: "preview", e2eSecret: undefined },
    "",
  );
  assertEquals(result, false);
});

test("production is refused with the right secret", () => {
  const result = canReset(
    { appEnvironment: "production", e2eSecret: "s" },
    "s",
  );
  assertEquals(result, false);
});

test("development is refused", () => {
  const result = canReset(
    { appEnvironment: "development", e2eSecret: "s" },
    "s",
  );
  assertEquals(result, false);
});
