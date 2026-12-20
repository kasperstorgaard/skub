import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getArchiveMonths, getDayHref, getMonthName } from "@/game/archive.ts";

test("getMonthName() is the English month name", () => {
  const result = getMonthName(Temporal.PlainDate.from("2026-11-05"));

  assertEquals(result, "November");
});

test("getArchiveMonths() starts at the first slot", () => {
  const result = getArchiveMonths({ from: 1, to: 40 });

  assertEquals(result[0], {
    key: "2026-01",
    name: "January",
    number: 1,
    date: "2026-01-01",
  });
});

test("getArchiveMonths() lists each month up to the last slot", () => {
  const result = getArchiveMonths({ from: 1, to: 40 });

  assertEquals(
    result.map(({ key }) => key),
    ["2026-01", "2026-02"],
  );
});

test("getArchiveMonths() starts a later month on its first of the month", () => {
  const result = getArchiveMonths({ from: 1, to: 40 });

  assertEquals(result[1]?.number, 32);
});

test("getArchiveMonths() starts a partial first month on the first slot", () => {
  const result = getArchiveMonths({ from: 10, to: 40 });

  assertEquals(result[0]?.date, "2026-01-10");
});

test("getDayHref() sets the date and keeps other params", () => {
  const result = getDayHref(
    "https://skub.app/puzzles?a=1&date=2026-01-02",
    Temporal.PlainDate.from("2026-01-09"),
  );

  assertEquals(result, "/puzzles?a=1&date=2026-01-09");
});
