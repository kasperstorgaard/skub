import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getPosthogHeaders, getPosthogTarget } from "./posthog-proxy.ts";

test("sends the API to the EU host, keeping the query", () => {
  const result = getPosthogTarget({ pathname: "/ph/e/", search: "?ip=1" });

  assertEquals(result, "https://eu.i.posthog.com/e/?ip=1");
});

test("sends static files to the EU assets host", () => {
  const result = getPosthogTarget({
    pathname: "/ph/static/array.js",
    search: "",
  });

  assertEquals(result, "https://eu-assets.i.posthog.com/static/array.js");
});

test("sends array files to the EU assets host", () => {
  const result = getPosthogTarget({
    pathname: "/ph/array/phc_key/config.js",
    search: "",
  });

  assertEquals(
    result,
    "https://eu-assets.i.posthog.com/array/phc_key/config.js",
  );
});

test("leaves paths outside /ph/ alone", () => {
  const result = getPosthogTarget({ pathname: "/phone", search: "" });

  assertEquals(result, undefined);
});

test("does not mistake a path that only starts with static for an asset", () => {
  const result = getPosthogTarget({ pathname: "/ph/statics", search: "" });

  assertEquals(result, "https://eu.i.posthog.com/statics");
});

test("drops the cookie", () => {
  const result = getPosthogHeaders(new Headers({ cookie: "player=1" }));

  assertEquals(result.has("cookie"), false);
});

test("drops the host", () => {
  const result = getPosthogHeaders(new Headers({ host: "skub.app" }));

  assertEquals(result.has("host"), false);
});

test("passes on the visitor's address", () => {
  const result = getPosthogHeaders(
    new Headers({ "cf-connecting-ip": "203.0.113.7" }),
  );

  assertEquals(result.get("x-forwarded-for"), "203.0.113.7");
});

test("replaces an address the visitor sent themselves", () => {
  const result = getPosthogHeaders(
    new Headers({
      "cf-connecting-ip": "203.0.113.7",
      "x-forwarded-for": "1.1.1.1",
    }),
  );

  assertEquals(result.get("x-forwarded-for"), "203.0.113.7");
});

test("keeps a PostHog key as the credential", () => {
  const result = getPosthogHeaders(
    new Headers({ authorization: "Bearer phc_abc" }),
  );

  assertEquals(result.get("authorization"), "Bearer phc_abc");
});

test("drops any other credential", () => {
  const result = getPosthogHeaders(
    new Headers({ authorization: "Bearer session-token" }),
  );

  assertEquals(result.has("authorization"), false);
});

test("keeps the other headers", () => {
  const result = getPosthogHeaders(
    new Headers({ "content-type": "text/plain" }),
  );

  assertEquals(result.get("content-type"), "text/plain");
});

test("getPosthogHeaders drops a spoofed x-forwarded-for when there is no visitor address", () => {
  const result = getPosthogHeaders(
    new Headers({ "x-forwarded-for": "1.1.1.1" }),
  );

  assertEquals(result.get("x-forwarded-for"), null);
});
