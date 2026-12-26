// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  clearTestUser,
  getSessionPlayerId,
  getTestUser,
  seedUser,
  uniqueName,
} from "../../../e2e/helpers.ts";
import { ProfilePage } from "./profile-page.ts";

test("a signed-in player who visits their profile sees their saved username", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2ezra") });
  await addUserCookie(context, user.id);

  const profile = new ProfilePage(page);
  await profile.goto();

  await expect(profile.usernameInput).toHaveValue(user.name);
});

// -- Storage checks: exceptions to user-centric e2e ---
// These inspect the store and cookies directly instead of what a player sees.
// Kept because the cookie-first profile is what pages rely on; a regression
// here is silent in the UI until store latency or stale data shows.

test("a new visitor's record is stored only once they save a username", async ({
  page,
  context,
}) => {
  const name = uniqueName("e2eve");
  const profile = new ProfilePage(page);
  await profile.goto();
  const userId = await getSessionPlayerId(context);
  const before = await getTestUser(userId);

  await profile.usernameInput.fill(name);
  await profile.saveButton.click();

  // The Save button is gone only once the server has stored the name.
  await expect(profile.saveButton).toBeHidden();
  expect({ before, after: (await getTestUser(userId))?.name }).toEqual({
    before: null,
    after: name,
  });
});

test("a returning player's visit stores their profile in a cookie", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eli"), theme: "dracula" });
  await addUserCookie(context, user.id);

  await new ProfilePage(page).goto();

  const cookieNames = (await context.cookies()).map(({ name }) => name);
  expect(cookieNames).toContain("profile");
});

test("a returning player's theme renders from the cookie once their record is gone", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eli"), theme: "dracula" });
  await addUserCookie(context, user.id);
  await new ProfilePage(page).goto();

  await clearTestUser(user.id);
  await page.reload();

  // oxlint-disable-next-line skub/e2e-role-locators -- the theme is an attribute of the root element, which has no role
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dracula");
});
