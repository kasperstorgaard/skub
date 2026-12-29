import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import { resolveAppEnvironment, resolveEnv } from "@/server/env.ts";

test("development is flagged by isDev", () => {
  const result = resolveEnv({ isDev: true });
  assertEquals(result.appEnvironment, "development");
});

test("development falls back to the dev signing key", () => {
  const result = resolveEnv({ isDev: true });
  assertEquals(result.cookieSigningKey, "skub-dev-cookie-signing-key");
});

test("development uses a provided signing key", () => {
  const result = resolveEnv({ isDev: true, cookieSigningKey: "k" });
  assertEquals(result.cookieSigningKey, "k");
});

test("development cookies are not secure", () => {
  const result = resolveEnv({ isDev: true });
  assertEquals(result.secure, false);
});

test("preview is read from the var", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "preview",
    cookieSigningKey: "k",
  });
  assertEquals(result.appEnvironment, "preview");
});

test("production is read from the var", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
  });
  assertEquals(result.appEnvironment, "production");
});

test("deployed cookies are secure", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "preview",
    cookieSigningKey: "k",
  });
  assertEquals(result.secure, true);
});

test("deployed uses the secret as the signing key", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
  });
  assertEquals(result.cookieSigningKey, "k");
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

test("preview keeps the e2e secret", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "preview",
    cookieSigningKey: "k",
    e2eSecret: "e",
  });
  assertEquals(result.e2eSecret, "e");
});

test("production drops the e2e secret", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
    e2eSecret: "e",
  });
  assertEquals(result.e2eSecret, undefined);
});

test("development keeps the e2e secret", () => {
  const result = resolveEnv({ isDev: true, e2eSecret: "e" });
  assertEquals(result.e2eSecret, "e");
});

test("the app environment resolves without the signing key", () => {
  const result = resolveAppEnvironment({ isDev: false, appEnv: "preview" });
  assertEquals(result, "preview");
});

test("production keeps the import secret", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
    importSecret: "i",
  });
  assertEquals(result.importSecret, "i");
});

test("an empty import secret is unset", () => {
  const result = resolveEnv({ isDev: true, importSecret: "" });
  assertEquals(result.importSecret, undefined);
});

test("production reads the PostHog key", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
    posthogApiKey: "phc_x",
  });
  assertEquals(result.posthogApiKey, "phc_x");
});

test("previews read the PostHog key", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "preview",
    cookieSigningKey: "k",
    posthogApiKey: "phc_x",
  });
  assertEquals(result.posthogApiKey, "phc_x");
});

test("development drops the PostHog key", () => {
  const result = resolveEnv({ isDev: true, posthogApiKey: "phc_x" });
  assertEquals(result.posthogApiKey, undefined);
});

test("production reads the pioneer path limit", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
    pioneerPathLimit: "3",
  });
  assertEquals(result.pioneerPathLimit, 3);
});

test("an unset pioneer path limit is one", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
  });
  assertEquals(result.pioneerPathLimit, 1);
});

test("a pioneer path limit that is not a positive whole number is one", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
    pioneerPathLimit: "2.5",
  });
  assertEquals(result.pioneerPathLimit, 1);
});

test("a pioneer path limit below one is one", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "production",
    cookieSigningKey: "k",
    pioneerPathLimit: "0",
  });
  assertEquals(result.pioneerPathLimit, 1);
});

test("previews ignore the pioneer path limit", () => {
  const result = resolveEnv({
    isDev: false,
    appEnv: "preview",
    cookieSigningKey: "k",
    pioneerPathLimit: "3",
  });
  assertEquals(result.pioneerPathLimit, 1);
});
