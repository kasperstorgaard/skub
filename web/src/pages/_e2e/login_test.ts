// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addSessionCookie,
  getLatestPuzzleSlug,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../e2e/helpers.ts";
import { ProfilePage } from "./profile-page.ts";

// Stops at the Auth0 dev tenant's login page: the callback isn't driven.

test("a visitor who chooses to log in is sent to Auth0", async ({ page }) => {
  const profile = new ProfilePage(page);
  await profile.goto();

  await profile.loginLink.click();

  await expect(page).toHaveURL(/^https:\/\/[^/]+\.auth0\.com\//);
});

test("a logged-in player sees a solve made on another device", async ({
  page,
  context,
}) => {
  const email = `${uniqueName("e2e")}@example.com`;
  const user = await seedUser({ name: uniqueName("e2esync"), email });
  // This device last synced long ago, before the solve below.
  await addSessionCookie(context, user.id, { syncedAt: 0 });
  const puzzleSlug = await getLatestPuzzleSlug();
  await seedSolution({
    puzzleSlug,
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution(puzzleSlug),
  });

  const profile = new ProfilePage(page);
  await profile.goto();

  await expect(profile.statsHeading).toBeVisible();
});
