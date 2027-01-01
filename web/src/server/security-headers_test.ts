import { assertEquals, assertStringIncludes } from "@std/assert";
import { test } from "bun:test";

import { buildSecurityHeaders } from "./security-headers.ts";

test("a response that is no page only forbids sniffing", () => {
  const result = buildSecurityHeaders({
    isHtml: false,
    secure: true,
    nonce: "abc",
  });

  assertEquals(result, { "x-content-type-options": "nosniff" });
});

test("a page may not be framed", () => {
  const result = buildSecurityHeaders({
    isHtml: true,
    secure: false,
    nonce: "abc",
  });

  assertEquals(result["x-frame-options"], "DENY");
});

test("a secure page is held to https for a year", () => {
  const result = buildSecurityHeaders({
    isHtml: true,
    secure: true,
    nonce: "abc",
  });

  assertEquals(
    result["strict-transport-security"],
    "max-age=31536000; includeSubDomains",
  );
});

test("a secure page's policy lets its own inline scripts run by nonce", () => {
  const result = buildSecurityHeaders({
    isHtml: true,
    secure: true,
    nonce: "abc",
  });

  assertStringIncludes(result["content-security-policy"], "'nonce-abc'");
});
