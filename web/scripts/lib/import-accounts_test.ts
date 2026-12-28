import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { toAccounts } from "./import-accounts.ts";

test("a session without a player record still makes a player", () => {
  const sessions = [{ id: "s1", sub: "auth0|a", playerId: "p1" }];

  const result = toAccounts([], sessions);

  assertEquals(result, [
    { id: "p1", sessions: [{ id: "s1", sub: "auth0|a" }] },
  ]);
});
