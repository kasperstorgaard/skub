import { expect, test } from "@playwright/test";

import { ProfilePage } from "./profile-page.ts";

// Stops at the Auth0 dev tenant's login page: the callback isn't driven.

test("a visitor who chooses to log in is sent to Auth0", async ({ page }) => {
  const profile = new ProfilePage(page);
  await profile.goto();

  await profile.loginLink.click();

  await expect(page).toHaveURL(/^https:\/\/[^/]+\.auth0\.com\//);
});
