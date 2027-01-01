import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  clearConsentCookie,
  clearLegacyCookies,
  clearLoginCookie,
  generateTrackingId,
  getConsentCookie,
  isHintUsed,
  getLegacyAuthSessionId,
  getLegacyUserId,
  getLoginCookie,
  getProfileCookie,
  getProgressCookie,
  getSeenStats,
  getSessionCookie,
  setConsentCookie,
  setHintCookie,
  setLegacyAuthSessionId,
  setLegacyUserId,
  setLoginCookie,
  setProfileCookie,
  setSeenStats,
  setSessionCookie,
  signProfile,
  signProgress,
  writeProgressCookie,
} from "./cookies.ts";

test("getSessionCookie() reads back a session it set", async () => {
  const out = new Headers();
  await setSessionCookie(
    out,
    { sessionId: "s1", playerId: "p1" },
    { secret: "key", secure: true },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getSessionCookie(new Headers({ cookie }), "key");

  assertEquals(result, { sessionId: "s1", playerId: "p1" });
});

test("getSessionCookie() rejects a session signed with another key", async () => {
  const out = new Headers();
  await setSessionCookie(
    out,
    { sessionId: "s1", playerId: "p1" },
    { secret: "other", secure: true },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getSessionCookie(new Headers({ cookie }), "key");

  assertEquals(result, null);
});

test("getSessionCookie() is null without a cookie", async () => {
  const result = await getSessionCookie(new Headers(), "key");

  assertEquals(result, null);
});

test("getSessionCookie() is null for an unsigned value", async () => {
  const headers = new Headers({ cookie: "session=p1" });

  const result = await getSessionCookie(headers, "key");

  assertEquals(result, null);
});

test("setSessionCookie() sets a one-year httpOnly cookie", async () => {
  const out = new Headers();

  await setSessionCookie(
    out,
    { sessionId: "s1", playerId: "p1" },
    { secret: "key", secure: true },
  );

  const result = out.getSetCookie()[0].split("; ").slice(1).toSorted();
  assertEquals(result, [
    "HttpOnly",
    "Max-Age=31536000",
    "Path=/",
    "SameSite=Lax",
    "Secure",
  ]);
});

test("getLegacyUserId() reads the raw user_id", () => {
  const headers = new Headers({ cookie: "user_id=u1" });

  const result = getLegacyUserId(headers);

  assertEquals(result, "u1");
});

test("setLegacyUserId() sets the raw user_id for five years", () => {
  const out = new Headers();

  setLegacyUserId(out, "u1", true);

  assertEquals(out.getSetCookie()[0].includes("Max-Age=157680000"), true);
});

test("getLegacyAuthSessionId() reads the raw auth_session", () => {
  const headers = new Headers({ cookie: "auth_session=a1" });

  const result = getLegacyAuthSessionId(headers);

  assertEquals(result, "a1");
});

test("setLegacyAuthSessionId() sets the raw auth_session", () => {
  const out = new Headers();

  setLegacyAuthSessionId(out, "a1", true);

  assertEquals(out.getSetCookie()[0].split("; ")[0], "auth_session=a1");
});

test("clearLegacyCookies() expires both legacy cookies", () => {
  const out = new Headers();

  clearLegacyCookies(out);

  const result = out.getSetCookie().map((line) => line.split("=")[0]);
  assertEquals(result, ["user_id", "auth_session"]);
});

test("setConsentCookie() leaves the cookie readable by the client", () => {
  const out = new Headers();

  setConsentCookie(out, "declined", true);

  assertEquals(out.getSetCookie()[0].includes("HttpOnly"), false);
});

test("getConsentCookie() reads the choice", () => {
  const headers = new Headers({ cookie: "tracking_id=declined" });

  const result = getConsentCookie(headers);

  assertEquals(result, "declined");
});

test("getConsentCookie() is undefined when unanswered", () => {
  const result = getConsentCookie(new Headers());

  assertEquals(result, undefined);
});

test("clearConsentCookie() expires tracking_id", () => {
  const out = new Headers();

  clearConsentCookie(out);

  assertEquals(out.getSetCookie()[0].startsWith("tracking_id=;"), true);
});

test("generateTrackingId() makes a UUID", () => {
  const result = generateTrackingId();

  assertEquals(result.length, 36);
});

test("isHintUsed() is false without a cookie", () => {
  const result = isHintUsed(new Headers());

  assertEquals(result, false);
});

test("isHintUsed() is true once spent", () => {
  const headers = new Headers({ cookie: "hint_used=1" });

  const result = isHintUsed(headers);

  assertEquals(result, true);
});

test("setHintCookie() scopes the cookie to the puzzle path for a day", () => {
  const out = new Headers();

  setHintCookie(out, { slug: "karla", secure: true });

  const result = out
    .getSetCookie()[0]
    .split("; ")
    .filter((a) => a.startsWith("Max-Age") || a.startsWith("Path"))
    .toSorted();
  assertEquals(result, ["Max-Age=86400", "Path=/puzzles/karla"]);
});

test("getSeenStats() reads back the stats it set", () => {
  const out = new Headers();
  setSeenStats(out, { streak: 3, stars: 11, first: 1 }, true);
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = getSeenStats(new Headers({ cookie }));

  assertEquals(result, { streak: 3, stars: 11, first: 1 });
});

test("getProfileCookie() reads the `profile` cookie", async () => {
  const value = await signProfile(`{"v":1,"id":"u1"}`, "key");
  const req = new Request("https://skub.app/", {
    headers: { cookie: `profile=${value}` },
  });

  const result = await getProfileCookie(req, "key");

  assertEquals(result, { id: "u1" });
});

test("setProfileCookie() sets a five-year httpOnly `profile` cookie", () => {
  const out = new Headers();

  setProfileCookie(out, "v", true);

  const result = out.getSetCookie();
  assertEquals(result, [
    "profile=v; Secure; HttpOnly; Max-Age=157680000; SameSite=Lax; Path=/",
  ]);
});

test("getProgressCookie() reads the `progress` cookie", async () => {
  const keys = { secret: "key", manifest: [{ slug: "karla", number: 1 }] };
  const progress = {
    progress: {},
    score: { karla: { stars: 1, pioneer: false } },
    bests: { karla: { hard: 4 } },
    rated: [],
  };
  const value = await signProgress(progress, "u1", keys);
  const req = new Request("https://skub.app/", {
    headers: { cookie: `progress=${value}` },
  });

  const result = await getProgressCookie(req, "u1", keys);

  assertEquals(result?.bests, { karla: { hard: 4 } });
});

test("writeProgressCookie() sets a five-year httpOnly `progress` cookie", async () => {
  const out = new Headers();
  const progress = {
    progress: {},
    score: {},
    bests: {},
    rated: [],
  };

  await writeProgressCookie(out, progress, {
    userId: "u1",
    secret: "key",
    manifest: [],
    secure: true,
  });

  const result = out.getSetCookie()[0].replace(/=[^;]+/, "=v");
  assertEquals(
    result,
    "progress=v; Secure; HttpOnly; Max-Age=157680000; SameSite=Lax; Path=/",
  );
});

test("writeProgressCookie() clears the cookie when the progress is too big", async () => {
  const out = new Headers();
  const progress = {
    progress: {},
    score: {},
    bests: {},
    rated: [],
  };

  await writeProgressCookie(out, progress, {
    userId: "u".repeat(4000),
    secret: "key",
    manifest: [],
    secure: true,
  });

  const result = out.getSetCookie()[0];
  assertEquals(result.startsWith("progress=;"), true);
});

test("getLoginCookie() reads back the handshake for its state", async () => {
  const out = new Headers();
  await setLoginCookie(
    out,
    { state: "s1", codeVerifier: "v", returnTo: "/profile" },
    { secret: "key", secure: true, now: 1000 },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getLoginCookie(new Headers({ cookie }), {
    secret: "key",
    state: "s1",
    now: 2000,
  });

  assertEquals(result, {
    state: "s1",
    codeVerifier: "v",
    returnTo: "/profile",
  });
});

test("getLoginCookie() refuses another login's state", async () => {
  const out = new Headers();
  await setLoginCookie(
    out,
    { state: "s1", codeVerifier: "v", returnTo: "/profile" },
    { secret: "key", secure: true, now: 1000 },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getLoginCookie(new Headers({ cookie }), {
    secret: "key",
    state: "s2",
    now: 2000,
  });

  assertEquals(result, null);
});

test("getLoginCookie() refuses a handshake ten minutes old", async () => {
  const out = new Headers();
  await setLoginCookie(
    out,
    { state: "s1", codeVerifier: "v", returnTo: "/profile" },
    { secret: "key", secure: true, now: 1000 },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getLoginCookie(new Headers({ cookie }), {
    secret: "key",
    state: "s1",
    now: 601000,
  });

  assertEquals(result, null);
});

test("getLoginCookie() rejects a handshake signed with another key", async () => {
  const out = new Headers();
  await setLoginCookie(
    out,
    { state: "s1", codeVerifier: "v", returnTo: "/profile" },
    { secret: "key", secure: true, now: 1000 },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getLoginCookie(new Headers({ cookie }), {
    secret: "other",
    state: "s1",
    now: 2000,
  });

  assertEquals(result, null);
});

test("getLoginCookie() is null for a browser that began no login", async () => {
  const result = await getLoginCookie(new Headers(), {
    secret: "key",
    state: "s1",
    now: 1000,
  });

  assertEquals(result, null);
});

test("setLoginCookie() sets a ten-minute httpOnly cookie", async () => {
  const out = new Headers();

  await setLoginCookie(
    out,
    { state: "s1", codeVerifier: "v", returnTo: "/" },
    { secret: "key", secure: true, now: 1000 },
  );

  const result = out.getSetCookie()[0].split("; ").slice(1).toSorted();
  assertEquals(result, [
    "HttpOnly",
    "Max-Age=600",
    "Path=/",
    "SameSite=Lax",
    "Secure",
  ]);
});

test("clearLoginCookie() expires the handshake", () => {
  const out = new Headers();

  clearLoginCookie(out);

  const result = out.getSetCookie()[0].split("; ")[0];
  assertEquals(result, "login=");
});

test("getSessionCookie() reads back a login and when it was checked", async () => {
  const out = new Headers();
  await setSessionCookie(
    out,
    { sessionId: "s1", playerId: "p1", login: true, checkedAt: 1000 },
    { secret: "key", secure: true },
  );
  const cookie = out.getSetCookie()[0].split(";")[0];

  const result = await getSessionCookie(new Headers({ cookie }), "key");

  assertEquals(result, {
    sessionId: "s1",
    playerId: "p1",
    login: true,
    checkedAt: 1000,
  });
});
