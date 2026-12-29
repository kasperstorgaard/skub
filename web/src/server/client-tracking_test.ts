import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getClientTracking } from "@/server/client-tracking.ts";

test("an accepted visitor gets the key and their tracking id", () => {
  const result = getClientTracking("phc_key", "a-tracking-id");

  assertEquals(result, { apiKey: "phc_key", trackingId: "a-tracking-id" });
});

test("a visitor who declined gets the key and no tracking id", () => {
  const result = getClientTracking("phc_key", "declined");

  assertEquals(result, { apiKey: "phc_key", trackingId: null });
});

test("a visitor who has not answered the banner gets nothing", () => {
  const result = getClientTracking("phc_key", undefined);

  assertEquals(result, null);
});

test("a build without the key gets nothing", () => {
  const result = getClientTracking(undefined, "a-tracking-id");

  assertEquals(result, null);
});
