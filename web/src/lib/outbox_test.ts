import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getWaitingText } from "./outbox.ts";

test("getWaitingText speaks of one solve as it", () => {
  const result = getWaitingText(1);

  assertEquals(
    result,
    "1 solve is waiting on this device. Logging out deletes it.",
  );
});

test("getWaitingText speaks of several solves as them", () => {
  const result = getWaitingText(3);

  assertEquals(
    result,
    "3 solves are waiting on this device. Logging out deletes them.",
  );
});
