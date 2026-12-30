import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getLinkedSessionId } from "@/server/session-link.ts";

test("getLinkedSessionId() gives the session id of a live session", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000 - 5 * 60_000,
      sessionStartTimestamp: 1_800_000_000_000 - 3_600_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, "abc");
});

test("getLinkedSessionId() gives nothing to a visitor who has not accepted", () => {
  const result = getLinkedSessionId(
    false,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000,
      sessionStartTimestamp: 1_800_000_000_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, undefined);
});

test("getLinkedSessionId() gives nothing without a cookie", () => {
  const result = getLinkedSessionId(true, null, 1_800_000_000_000);

  assertEquals(result, undefined);
});

test("getLinkedSessionId() gives nothing when the cookie has no session", () => {
  const result = getLinkedSessionId(true, {}, 1_800_000_000_000);

  assertEquals(result, undefined);
});

test("getLinkedSessionId() gives nothing when the session has no activity time", () => {
  const result = getLinkedSessionId(
    true,
    { sessionId: "abc", sessionStartTimestamp: 1_800_000_000_000 },
    1_800_000_000_000,
  );

  assertEquals(result, undefined);
});

test("getLinkedSessionId() keeps a session active exactly 30 minutes ago", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000 - 30 * 60_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, "abc");
});

test("getLinkedSessionId() drops a session idle for over 30 minutes", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000 - 31 * 60_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, undefined);
});

test("getLinkedSessionId() drops a session whose activity is over 30 minutes ahead", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000 + 31 * 60_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, undefined);
});

test("getLinkedSessionId() drops a session started over 24 hours ago, however recent its activity", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000,
      sessionStartTimestamp: 1_800_000_000_000 - 25 * 3_600_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, undefined);
});

test("getLinkedSessionId() drops a session whose start is over 24 hours ahead", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000,
      sessionStartTimestamp: 1_800_000_000_000 + 25 * 3_600_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, undefined);
});

test("getLinkedSessionId() checks only activity when the cookie has no start time", () => {
  const result = getLinkedSessionId(
    true,
    {
      sessionId: "abc",
      sessionLastActivityTimestamp: 1_800_000_000_000 - 60_000,
    },
    1_800_000_000_000,
  );

  assertEquals(result, "abc");
});
