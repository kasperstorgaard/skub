import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getMedian,
  judgeFresh,
  judgeLogout,
  judgePlayer,
  judgeProfile,
  judgeSession,
  judgeStale,
  judgeStreak,
  pickSpread,
  readCookie,
} from "./import-judge.ts";

test("a cleared cookie reads as empty", () => {
  const setCookies = ["auth_session=; Path=/; Max-Age=0"];

  const result = readCookie(setCookies, "auth_session");

  assertEquals(result, "");
});

test("a visit answered as someone else is not recognised", () => {
  const session = btoa(JSON.stringify({ playerId: "new" }));
  const answer = { status: 200, setCookies: [`session=${session}.tag`] };

  const result = judgePlayer(answer, "p1");

  assertEquals(result, "not recognised");
});

test("an old session that logs its player in passes", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const profile = btoa(JSON.stringify({ sessionId: "s1", email: "a@b.dk" }));
  const answer = {
    status: 200,
    setCookies: [
      `session=${session}.tag`,
      `profile=${profile}.tag`,
      "auth_session=s1; Path=/",
    ],
  };

  const result = judgeSession(answer, {
    playerId: "p1",
    sessionId: "s1",
    email: "a@b.dk",
  });

  assertEquals(result, undefined);
});

test("a recognised player without their email is shown as logged out", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const profile = btoa(JSON.stringify({ sessionId: "s1" }));
  const answer = {
    status: 200,
    setCookies: [
      `session=${session}.tag`,
      `profile=${profile}.tag`,
      "auth_session=s1; Path=/",
    ],
  };

  const result = judgeSession(answer, {
    playerId: "p1",
    sessionId: "s1",
    email: "a@b.dk",
  });

  assertEquals(result, "shown as logged out");
});

test("a session whose old cookie is cleared fails", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const answer = {
    status: 200,
    setCookies: [`session=${session}.tag`, "auth_session=; Max-Age=0"],
  };

  const result = judgeSession(answer, { playerId: "p1", sessionId: "s1" });

  assertEquals(result, "old cookie dropped");
});

test("the median of an even count is the middle pair's mean", () => {
  const values = [40, 10, 30, 20];

  const result = getMedian(values);

  assertEquals(result, 25);
});

test("a spread pick keeps the first and the last", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  const result = pickSpread(items, 3);

  assertEquals(result, [1, 5, 9]);
});

test("a rebuilt profile without the backup's name lost it", () => {
  const profile = btoa(JSON.stringify({ name: "Forged", theme: "dark" }));

  const result = judgeProfile([`profile=${profile}.tag`], {
    name: "Ada",
    theme: "dark",
  });

  assertEquals(result, "name lost");
});

test("a rebuilt profile without the backup's theme lost it", () => {
  const profile = btoa(JSON.stringify({ name: "Ada", theme: "forged" }));

  const result = judgeProfile([`profile=${profile}.tag`], {
    name: "Ada",
    theme: "dark",
  });

  assertEquals(result, "theme lost");
});

test("a rebuilt profile with the backup's name and theme passes", () => {
  const profile = btoa(JSON.stringify({ name: "Ada", theme: "dark" }));

  const result = judgeProfile([`profile=${profile}.tag`], {
    name: "Ada",
    theme: "dark",
  });

  assertEquals(result, undefined);
});

test("a backup without a name or theme asks nothing of the profile", () => {
  const result = judgeProfile([], {});

  assertEquals(result, undefined);
});

test("a session visit whose profile lost the name is judged on it", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const profile = btoa(JSON.stringify({ sessionId: "s1", name: "Forged" }));
  const answer = {
    status: 200,
    setCookies: [
      `session=${session}.tag`,
      `profile=${profile}.tag`,
      "auth_session=s1; Path=/",
    ],
  };

  const result = judgeSession(answer, {
    playerId: "p1",
    sessionId: "s1",
    name: "Ada",
  });

  assertEquals(result, "name lost");
});

test("progress missing a backup solve is missing solves", () => {
  const puzzles = [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ];

  const result = judgeStreak(new Set(["b"]), ["a", "b"], puzzles);

  assertEquals(result, "solves missing");
});

test("progress with an extra solve that lengthens the streak differs", () => {
  const puzzles = [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
    { slug: "c", number: 3 },
  ];

  const result = judgeStreak(new Set(["a", "b", "c"]), ["b", "c"], puzzles);

  assertEquals(result, "streak differs");
});

test("progress with the backup's solves keeps the streak", () => {
  const puzzles = [
    { slug: "a", number: 1 },
    { slug: "b", number: 2 },
  ];

  const result = judgeStreak(new Set(["a", "b"]), ["a", "b"], puzzles);

  assertEquals(result, undefined);
});

test("a stale auth_session left set is kept", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const answer = {
    status: 200,
    setCookies: [`session=${session}.tag`, "auth_session=abc; Path=/"],
  };

  const result = judgeStale(answer, "p1");

  assertEquals(result, "stale cookie kept");
});

test("a stale auth_session cleared while the player is known passes", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const answer = {
    status: 200,
    setCookies: [`session=${session}.tag`, "auth_session=; Path=/; Max-Age=0"],
  };

  const result = judgeStale(answer, "p1");

  assertEquals(result, undefined);
});

test("a logout that leaves a cookie names it", () => {
  const answer = {
    status: 303,
    setCookies: [
      "session=; Path=/",
      "user_id=; Path=/",
      "auth_session=; Path=/",
      "profile=x.tag; Path=/",
      "progress=; Path=/",
    ],
  };

  const result = judgeLogout(answer);

  assertEquals(result, "not cleared: profile");
});

test("a logout that is not a redirect fails on the status", () => {
  const result = judgeLogout({ status: 200, setCookies: [] });

  assertEquals(result, "HTTP 200");
});

test("a logout that clears every identity cookie passes", () => {
  const answer = {
    status: 303,
    setCookies: [
      "session=; Path=/",
      "user_id=; Path=/",
      "auth_session=; Path=/",
      "profile=; Path=/",
      "progress=; Path=/",
    ],
  };

  const result = judgeLogout(answer);

  assertEquals(result, undefined);
});

test("a visit answered as the same player after logout is not fresh", () => {
  const session = btoa(JSON.stringify({ playerId: "p1" }));
  const answer = { status: 200, setCookies: [`session=${session}.tag`] };

  const result = judgeFresh(answer, "p1");

  assertEquals(result, "still the old player");
});

test("a visit answered as another player after logout is fresh", () => {
  const session = btoa(JSON.stringify({ playerId: "p2" }));
  const answer = { status: 200, setCookies: [`session=${session}.tag`] };

  const result = judgeFresh(answer, "p1");

  assertEquals(result, undefined);
});
