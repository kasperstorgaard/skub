import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { resolveIdentity } from "./identity.ts";

test("resolveIdentity() takes the signed session first", async () => {
  const result = await resolveIdentity(
    {
      session: { sessionId: "s", playerId: "p-session" },
      profile: null,
      now: 3_600_000,
      authSessionId: "a",
      userId: "u",
    },
    {
      findLegacySession: () => Promise.resolve("p-legacy"),
      hasSession: () => Promise.resolve(true),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "p-session",
    source: "session",
    staleAuthSession: false,
  });
});

test("resolveIdentity() takes a vouched auth_session without an index lookup", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: { id: "p-profile", sessionId: "a" },
      now: 3_600_000,
      authSessionId: "a",
      userId: "u",
    },
    {
      findLegacySession: () => Promise.reject(new Error("read")),
      hasSession: () => Promise.resolve(true),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.playerId, "p-profile");
});

test("resolveIdentity() finds an auth_session through the index and its player", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: "a",
      userId: "u",
    },
    {
      findLegacySession: () => Promise.resolve("p-indexed"),
      hasSession: (playerId, id) =>
        Promise.resolve(playerId === "p-indexed" && id === "a"),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "p-indexed",
    source: "legacy-session",
    staleAuthSession: false,
    verifiedAt: 3_600_000,
  });
});

test("resolveIdentity() lets the session's player win over a stale user_id", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: "a",
      userId: "u-stale",
    },
    {
      findLegacySession: () => Promise.resolve("p-login"),
      hasSession: () => Promise.resolve(true),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.playerId, "p-login");
});

test("resolveIdentity() drops an index hit the player does not hold", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: "a",
      userId: "u",
    },
    {
      findLegacySession: () => Promise.resolve("p-indexed"),
      hasSession: () => Promise.resolve(false),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "u",
    source: "legacy-user",
    staleAuthSession: true,
  });
});

test("resolveIdentity() falls through an unindexed auth_session to a new player", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: "a",
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve(undefined),
      hasSession: () => Promise.resolve(false),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "p-new",
    source: "new",
    staleAuthSession: true,
  });
});

test("resolveIdentity() takes user_id as the player id without cookies of a login", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: "u",
    },
    {
      findLegacySession: () => Promise.reject(new Error("read")),
      hasSession: () => Promise.reject(new Error("read")),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "u",
    source: "legacy-user",
    staleAuthSession: false,
  });
});

test("resolveIdentity() mints a new player id for a visitor with no cookies", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve(undefined),
      hasSession: () => Promise.resolve(false),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.source, "new");
});

test("resolveIdentity() takes an anonymous session without reading for its record", async () => {
  const result = await resolveIdentity(
    {
      session: { sessionId: "s", playerId: "p" },
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve("p"),
      hasSession: () => Promise.reject(new Error("read")),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.source, "session");
});

test("resolveIdentity() takes a recently checked login without a read", async () => {
  const result = await resolveIdentity(
    {
      session: {
        sessionId: "s",
        playerId: "p",
        login: true,
        checkedAt: 3_599_000,
      },
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve("p"),
      hasSession: () => Promise.resolve(false),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.source, "session");
});

test("resolveIdentity() confirms a stale login whose session is on the record", async () => {
  const result = await resolveIdentity(
    {
      session: { sessionId: "s", playerId: "p", login: true, checkedAt: 0 },
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve("p"),
      hasSession: (playerId, id) =>
        Promise.resolve(playerId === "p" && id === "s"),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "p",
    source: "session",
    staleAuthSession: false,
    verifiedAt: 3_600_000,
  });
});

test("resolveIdentity() drops a stale login whose session was deleted", async () => {
  const result = await resolveIdentity(
    {
      session: { sessionId: "s", playerId: "p", login: true, checkedAt: 0 },
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve("p"),
      hasSession: () => Promise.resolve(false),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.playerId, "p-new");
});

test("resolveIdentity() keeps a stale login unconfirmed when its record can't be read", async () => {
  const result = await resolveIdentity(
    {
      session: { sessionId: "s", playerId: "p", login: true, checkedAt: 0 },
      profile: null,
      now: 3_600_000,
      authSessionId: undefined,
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve("p"),
      hasSession: () => Promise.reject(new Error("read")),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result, {
    playerId: "p",
    source: "session",
    staleAuthSession: false,
  });
});

test("resolveIdentity() keeps an indexed auth_session when its record can't be read", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: null,
      now: 3_600_000,
      authSessionId: "a",
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve("p"),
      hasSession: () => Promise.reject(new Error("read")),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.source, "legacy-session");
});

test("resolveIdentity() drops a vouched auth_session that was deleted", async () => {
  const result = await resolveIdentity(
    {
      session: null,
      profile: { id: "p", sessionId: "a" },
      now: 3_600_000,
      authSessionId: "a",
      userId: undefined,
    },
    {
      findLegacySession: () => Promise.resolve(undefined),
      hasSession: () => Promise.resolve(false),
      newPlayerId: () => "p-new",
    },
  );
  assertEquals(result.playerId, "p-new");
});
