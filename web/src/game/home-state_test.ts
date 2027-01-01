import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getHomeState } from "./home-state.ts";

test("getHomeState() has the launch news due for a returning player", () => {
  const visitor = {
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
    legacyUserId: "u1",
    consent: "declined",
    launchDismissed: false,
    offlineCopy: true,
  };

  const result = getHomeState(visitor);

  assertEquals(result, { isLaunchNewsDue: false });
});
