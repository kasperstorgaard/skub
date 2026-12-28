import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { answerSwitchCheck, describeSwitch } from "./switch-check.ts";

test("answers with its own headers alone, dropping cookies", async () => {
  const upstream = new Response("ok", {
    headers: { "set-cookie": "session=1", "x-build": "1" },
  });

  const result = await answerSwitchCheck(() => Promise.resolve(upstream));

  assertEquals(
    [...result.headers],
    [
      ["cache-control", "no-store"],
      ["content-type", "text/plain; charset=utf-8"],
      ["x-robots-tag", "noindex"],
    ],
  );
});

test("answers a failed check in plain text", async () => {
  const result = await answerSwitchCheck(() =>
    Promise.reject(new Error("store out of reach")),
  );

  assertEquals(
    await result.text(),
    "The check didn't go through. Please reload to try again.\n",
  );
});

test("states the login, name and solves", () => {
  const result = describeSwitch({
    source: "legacy-session",
    staleAuthSession: false,
    isLoggedIn: true,
    hasData: true,
    name: "Kasper",
    solved: 42,
  });

  assertEquals(result, "Logged in: yes\nName: Kasper\nPuzzles solved: 42\n");
});

test("counts a stale login as lost, even when logged in by user_id", () => {
  const result = describeSwitch({
    source: "legacy-user",
    staleAuthSession: true,
    isLoggedIn: true,
    hasData: true,
    solved: 3,
  });

  assertEquals(
    result,
    "Logged in: no, your old login was not recognised\nPuzzles solved: 3\n",
  );
});

test("counts a login without an email as lost", () => {
  const result = describeSwitch({
    source: "legacy-session",
    staleAuthSession: false,
    isLoggedIn: false,
    hasData: true,
    solved: 7,
  });

  assertEquals(
    result,
    "Logged in: no, your old login was not recognised\nPuzzles solved: 7\n",
  );
});

test("says when nothing is saved", () => {
  const result = describeSwitch({
    source: "legacy-user",
    staleAuthSession: false,
    isLoggedIn: false,
    hasData: false,
    solved: 0,
  });

  assertEquals(result, "Logged in: no\nNo saved data found\n");
});
