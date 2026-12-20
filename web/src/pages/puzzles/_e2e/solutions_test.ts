// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { SolutionsPage } from "./solutions-page.ts";

// Deno's second half, the Watch link, comes with the replay page.
test("a player's solve is on the solutions page", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2ellie") });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });

  const solutions = new SolutionsPage(page);
  await solutions.goto("karla");

  await expect(solutions.ownSolve(user.name)).toBeVisible();
});
