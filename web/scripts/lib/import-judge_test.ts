import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getMedian,
  judgePlayer,
  judgeSession,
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
