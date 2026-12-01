import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import { resolveEnv } from "#/server/env.ts";

test("development is flagged by isDev", () => {
  assertEquals(resolveEnv({ isDev: true }).appEnvironment, "development");
});

test("development falls back to the dev signing key", () => {
  assertEquals(
    resolveEnv({ isDev: true }).cookieSigningKey,
    "skub-dev-cookie-signing-key",
  );
});

test("development uses a provided signing key", () => {
  assertEquals(
    resolveEnv({ isDev: true, cookieSigningKey: "k" }).cookieSigningKey,
    "k",
  );
});

test("development cookies are not secure", () => {
  assertEquals(resolveEnv({ isDev: true }).secure, false);
});

test("preview is read from the var", () => {
  assertEquals(
    resolveEnv({ isDev: false, appEnv: "preview", cookieSigningKey: "k" })
      .appEnvironment,
    "preview",
  );
});

test("production is read from the var", () => {
  assertEquals(
    resolveEnv({ isDev: false, appEnv: "production", cookieSigningKey: "k" })
      .appEnvironment,
    "production",
  );
});

test("deployed cookies are secure", () => {
  assertEquals(
    resolveEnv({ isDev: false, appEnv: "preview", cookieSigningKey: "k" })
      .secure,
    true,
  );
});

test("deployed uses the secret as the signing key", () => {
  assertEquals(
    resolveEnv({ isDev: false, appEnv: "production", cookieSigningKey: "k" })
      .cookieSigningKey,
    "k",
  );
});

test("a missing secret outside development throws", () => {
  assertThrows(() => resolveEnv({ isDev: false, appEnv: "production" }));
});

test("an empty secret outside development throws", () => {
  assertThrows(() =>
    resolveEnv({ isDev: false, appEnv: "preview", cookieSigningKey: "" }),
  );
});

test("a missing app env outside development throws", () => {
  assertThrows(() => resolveEnv({ isDev: false, cookieSigningKey: "k" }));
});
