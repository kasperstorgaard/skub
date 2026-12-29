import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  buildProfile,
  isProfileFor,
  isResyncDue,
  legacyWrites,
  withProfileUpdate,
} from "./player.ts";

test("withProfileUpdate() sets the name and theme", () => {
  const result = withProfileUpdate(
    { id: "p" },
    { name: "Ada", theme: "dracula" },
  );
  assertEquals(result, {
    id: "p",
    name: "Ada",
    theme: "dracula",
  });
});

test("withProfileUpdate() sets the picked level", () => {
  const result = withProfileUpdate({ id: "p" }, { level: "easy" });
  assertEquals(result, { id: "p", level: "easy" });
});

test("withProfileUpdate() turns hard mode on", () => {
  const result = withProfileUpdate({ id: "p" }, { hardMode: true });
  assertEquals(result, { id: "p", hardMode: true });
});

test("withProfileUpdate() turns hard mode off", () => {
  const result = withProfileUpdate(
    { id: "p", hardMode: true },
    { hardMode: false },
  );
  assertEquals(result, { id: "p", hardMode: false });
});

test("withProfileUpdate() marks the tutorial done", () => {
  const result = withProfileUpdate({ id: "p" }, { tutorialDone: true });
  assertEquals(result, { id: "p", tutorialDone: true });
});

test("withProfileUpdate() keeps what the update leaves out", () => {
  const result = withProfileUpdate(
    { id: "p", name: "Ada", theme: "acid" },
    { theme: "ember" },
  );
  assertEquals(result.name, "Ada");
});

test("withProfileUpdate() is the same profile for an empty update", () => {
  const profile = { id: "p" };
  const result = withProfileUpdate(profile, {});
  assertEquals(result === profile, true);
});

test("buildProfile() is bare for a player with no record", () => {
  const result = buildProfile("p", null, { now: 5 });
  assertEquals(result, { id: "p", sessionId: undefined });
});

test("buildProfile() copies the record, nulls dropped, stamped with now", () => {
  const result = buildProfile(
    "p",
    {
      name: "Ada",
      theme: "skub",
      email: null,
      level: "hard",
      hardMode: true,
      tutorialDone: true,
    },
    { sessionId: "a", now: 5 },
  );
  assertEquals(result, {
    id: "p",
    sessionId: "a",
    syncedAt: 5,
    theme: "skub",
    name: "Ada",
    email: undefined,
    level: "hard",
    hardMode: true,
    tutorialDone: true,
  });
});

test("isProfileFor() rejects another player's profile", () => {
  const result = isProfileFor({ id: "other" }, "p");
  assertEquals(result, false);
});

test("isProfileFor() accepts the player's own profile", () => {
  const result = isProfileFor({ id: "p" }, "p");
  assertEquals(result, true);
});

test("legacyWrites() refreshes user_id for a legacy user", () => {
  const result = legacyWrites({ source: "legacy-user" }, "p", { userId: "p" });
  assertEquals(result, { userId: "p" });
});

test("legacyWrites() refreshes what a legacy-session player arrived with", () => {
  const result = legacyWrites({ source: "legacy-session" }, "p", {
    authSessionId: "a",
    userId: "u",
  });
  assertEquals(result, { authSessionId: "a", userId: "u" });
});

test("legacyWrites() writes nothing for a new player", () => {
  const result = legacyWrites({ source: "new" }, "p", {});
  assertEquals(result, {});
});

test("legacyWrites() writes nothing once the session cookie rules", () => {
  const result = legacyWrites({ source: "session" }, "p", { userId: "u" });
  assertEquals(result, {});
});

test("isResyncDue() is true for a logged-in device synced over 30 minutes ago", () => {
  const result = isResyncDue(
    { email: "ada@example.com", syncedAt: 0 },
    30 * 60 * 1000 + 1,
  );
  assertEquals(result, true);
});

test("isResyncDue() is false for a logged-in device synced 30 minutes ago", () => {
  const result = isResyncDue(
    { email: "ada@example.com", syncedAt: 0 },
    30 * 60 * 1000,
  );
  assertEquals(result, false);
});

test("isResyncDue() is true for a logged-in device never synced", () => {
  const result = isResyncDue(
    { email: "ada@example.com" },
    Date.UTC(2026, 11, 25),
  );
  assertEquals(result, true);
});

test("isResyncDue() is false for an anonymous player", () => {
  const result = isResyncDue({ syncedAt: 0 }, Date.UTC(2026, 11, 25));
  assertEquals(result, false);
});

test("isResyncDue() is false without a profile", () => {
  const result = isResyncDue(null, Date.UTC(2026, 11, 25));
  assertEquals(result, false);
});
