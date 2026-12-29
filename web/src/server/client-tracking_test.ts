import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getClientTracking } from "@/server/client-tracking.ts";

test("an accepted visitor gets the key and their tracking id", () => {
  const result = getClientTracking("phc_key", "preview", "a-tracking-id");

  assertEquals(result, {
    apiKey: "phc_key",
    environment: "preview",
    trackingId: "a-tracking-id",
  });
});

test("a visitor who declined gets the key and no tracking id", () => {
  const result = getClientTracking("phc_key", "preview", "declined");

  assertEquals(result, {
    apiKey: "phc_key",
    environment: "preview",
    trackingId: null,
  });
});

test("a visitor who has not answered the banner gets nothing", () => {
  const result = getClientTracking("phc_key", "preview", undefined);

  assertEquals(result, null);
});

test("a build without the key gets nothing", () => {
  const result = getClientTracking(undefined, "preview", "a-tracking-id");

  assertEquals(result, null);
});
