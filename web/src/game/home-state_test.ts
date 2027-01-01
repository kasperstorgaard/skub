import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getHomeState } from "./home-state.ts";

test("getHomeState() has the launch news due for a returning player", () => {
  const visitor = {
    today: "2027-01-01",
    legacyUserId: "u1",
    consent: "declined",
    launchDismissed: false,
    offlineCopy: false,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: true });
});

test("getHomeState() has no launch news for a new player", () => {
  const visitor = {
    today: "2027-01-01",
    legacyUserId: undefined,
    consent: "declined",
    launchDismissed: false,
    offlineCopy: false,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: false });
});

test("getHomeState() holds the launch news until consent is answered", () => {
  const visitor = {
    today: "2027-01-01",
    legacyUserId: "u1",
    consent: undefined,
    launchDismissed: false,
    offlineCopy: false,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: false });
});

test("getHomeState() has no launch news once dismissed", () => {
  const visitor = {
    today: "2027-01-01",
    legacyUserId: "u1",
    consent: "declined",
    launchDismissed: true,
    offlineCopy: false,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: false });
});

test("getHomeState() has no launch news on the offline copy", () => {
  const visitor = {
    today: "2027-01-01",
    legacyUserId: "u1",
    consent: "declined",
    launchDismissed: false,
    offlineCopy: true,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: false });
});

test("getHomeState() has the launch news due on the letter's last day", () => {
  const visitor = {
    today: "2027-01-07",
    legacyUserId: "u1",
    consent: "declined",
    launchDismissed: false,
    offlineCopy: false,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: true });
});

test("getHomeState() has no launch news after the letter's last day", () => {
  const visitor = {
    today: "2027-01-08",
    legacyUserId: "u1",
    consent: "declined",
    launchDismissed: false,
    offlineCopy: false,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: false });
});
