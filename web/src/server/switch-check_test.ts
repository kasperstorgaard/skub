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

test("tells a logged-in player their name and solves", () => {
  const result = describeSwitch({
    source: "legacy-session",
    staleAuthSession: false,
    hasData: true,
    name: "Kasper",
    solved: 42,
  });

  assertEquals(
    result,
    "Skub switch check (a temporary page)\n\nYou're logged in, through your old login cookie.\nName: Kasper\nPuzzles solved: 42\n",
  );
});

test("says an old login failed, and what still recognised the player", () => {
  const result = describeSwitch({
    source: "legacy-user",
    staleAuthSession: true,
    hasData: true,
    solved: 3,
  });

  assertEquals(
    result,
    "Skub switch check (a temporary page)\n\nYour old login cookie was sent but not recognised. This is the failure this page is here to catch.\nYou're recognised without a login, through your old user_id cookie.\nPuzzles solved: 3\n",
  );
});

test("says when nothing is saved for an old user_id", () => {
  const result = describeSwitch({
    source: "legacy-user",
    staleAuthSession: false,
    hasData: false,
    solved: 0,
  });

  assertEquals(
    result,
    "Skub switch check (a temporary page)\n\nYou're recognised without a login, through your old user_id cookie.\nNo saved data was found for you here.\n",
  );
});

test("says when no old cookie came", () => {
  const result = describeSwitch({
    source: "new",
    staleAuthSession: false,
    hasData: false,
    solved: 0,
  });

  assertEquals(
    result,
    "Skub switch check (a temporary page)\n\nYou're not recognised.\nNo old cookie came with this visit.\n",
  );
});
