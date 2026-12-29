import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getNextDailySlug } from "./next-daily.ts";

test("getNextDailySlug - picks the puzzle numbered one past today", () => {
  const result = getNextDailySlug(
    [
      { slug: "a", number: 4 },
      { slug: "b", number: 5 },
      { slug: "c", number: 6 },
    ],
    4,
  );

  assertEquals(result, "b");
});

test("getNextDailySlug - is undefined when tomorrow has no puzzle", () => {
  const result = getNextDailySlug([{ slug: "a", number: 4 }], 4);

  assertEquals(result, undefined);
});

test("getNextDailySlug - skips a hidden puzzle", () => {
  const result = getNextDailySlug([{ slug: "a", number: 5, hidden: true }], 4);

  assertEquals(result, undefined);
});
