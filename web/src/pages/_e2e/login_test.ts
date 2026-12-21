import { expect, test } from "@playwright/test";

import { ProfilePage } from "./profile-page.ts";

// Login seeds a session instead of driving Auth0, which has no test tenant.

test("a visitor who chooses to log in is sent to Auth0", async ({ page }) => {
  const profile = new ProfilePage(page);
  await profile.goto();

  await profile.loginLink.click();

  await expect(page).toHaveURL(/\/(authorize|u\/)/);
});
