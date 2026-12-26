import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { isSameUtcDay } from "./same-utc-day.ts";

test("isSameUtcDay() holds through the whole UTC day", () => {
  const result = isSameUtcDay(
    new Date("2026-03-04T00:00:00Z"),
    new Date("2026-03-04T23:59:59Z"),
  );

  assertEquals(result, true);
});

test("isSameUtcDay() turns over at UTC midnight, whatever the offset says", () => {
  const result = isSameUtcDay(
    new Date("2026-03-04T23:59:00+00:00"),
    new Date("2026-03-05T00:01:00+00:00"),
  );

  assertEquals(result, false);
});
