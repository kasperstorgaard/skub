import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getPosthogHeaders,
  getPosthogResponseHeaders,
  getPosthogTarget,
} from "./posthog-proxy.ts";

test("sends the API to the EU host, keeping the query", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/e/", search: "?ip=1" },
    "phc_key",
  );

  assertEquals(result, "https://eu.i.posthog.com/e/?ip=1");
});

test("sends the ingest endpoint remote config can name", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/i/v0/e/", search: "" },
    "phc_key",
  );

  assertEquals(result, "https://eu.i.posthog.com/i/v0/e/");
});

test("sends session replay", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/s/", search: "" },
    "phc_key",
  );

  assertEquals(result, "https://eu.i.posthog.com/s/");
});

test("sends feature flags", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/flags/", search: "" },
    "phc_key",
  );

  assertEquals(result, "https://eu.i.posthog.com/flags/");
});

test("sends static files to the EU assets host", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/static/array.js", search: "" },
    "phc_key",
  );

  assertEquals(result, "https://eu-assets.i.posthog.com/static/array.js");
});

test("sends versioned static files", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/static/1.469.0/posthog-recorder.js", search: "" },
    "phc_key",
  );

  assertEquals(
    result,
    "https://eu-assets.i.posthog.com/static/1.469.0/posthog-recorder.js",
  );
});

test("sends our project's loader", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/array/phc_key/config.js", search: "" },
    "phc_key",
  );

  assertEquals(
    result,
    "https://eu-assets.i.posthog.com/array/phc_key/config.js",
  );
});

test("sends our project's remote config", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/array/phc_key/config", search: "" },
    "phc_key",
  );

  assertEquals(result, "https://eu-assets.i.posthog.com/array/phc_key/config");
});

test("rejects another project's loader", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/array/phc_other/config.js", search: "" },
    "phc_key",
  );

  assertEquals(result, null);
});

test("rejects any loader without a key", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/array/undefined/config.js", search: "" },
    undefined,
  );

  assertEquals(result, null);
});

test("rejects an encoded way out of static", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/static/..%2Farray%2Fphc_other%2Fconfig.js", search: "" },
    "phc_key",
  );

  assertEquals(result, null);
});

test("rejects any other path", () => {
  const result = getPosthogTarget(
    { pathname: "/ph/api/surveys/", search: "" },
    "phc_key",
  );

  assertEquals(result, null);
});

test("leaves paths outside /ph/ alone", () => {
  const result = getPosthogTarget(
    { pathname: "/phone", search: "" },
    "phc_key",
  );

  assertEquals(result, undefined);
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

test("drops PostHog's cookies", () => {
  const result = getPosthogResponseHeaders(
    new Headers({ "set-cookie": "a=1" }),
  );

  assertEquals(result.has("set-cookie"), false);
});

test("drops a redirect's destination", () => {
  const result = getPosthogResponseHeaders(
    new Headers({ location: "https://example.com" }),
  );

  assertEquals(result.has("location"), false);
});

test("forbids sniffing a response's type", () => {
  const result = getPosthogResponseHeaders(new Headers({}));

  assertEquals(result.get("x-content-type-options"), "nosniff");
});

test("sandboxes a response opened as a page", () => {
  const result = getPosthogResponseHeaders(
    new Headers({ "content-type": "text/html" }),
  );

  assertEquals(
    result.get("content-security-policy"),
    "sandbox; default-src 'none'",
  );
});

test("keeps a response's type", () => {
  const result = getPosthogResponseHeaders(
    new Headers({ "content-type": "text/javascript" }),
  );

  assertEquals(result.get("content-type"), "text/javascript");
});
