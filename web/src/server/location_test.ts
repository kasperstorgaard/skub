import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getLocationProperties } from "@/server/location.ts";

test("getLocationProperties() names the country, continent and timezone", () => {
  const result = getLocationProperties({
    country: "DK",
    continent: "EU",
    timezone: "Europe/Copenhagen",
  });

  assertEquals(result, {
    $geoip_country_code: "DK",
    $geoip_country_name: "Denmark",
    $geoip_continent_code: "EU",
    $geoip_time_zone: "Europe/Copenhagen",
  });
});

test("getLocationProperties() keeps only the fields Cloudflare gave", () => {
  const result = getLocationProperties({ timezone: "Asia/Tokyo" });

  assertEquals(result, { $geoip_time_zone: "Asia/Tokyo" });
});

test("getLocationProperties() skips Tor, which is no place", () => {
  const result = getLocationProperties({
    country: "T1",
    continent: "T1",
    timezone: "UTC",
  });

  assertEquals(result, { $geoip_time_zone: "UTC" });
});
