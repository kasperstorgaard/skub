// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addSessionCookie,
  seedUser,
  uniqueName,
} from "../../../e2e/helpers.ts";
import { ProfilePage } from "./profile-page.ts";

// Login seeds a session instead of driving Auth0, which has no test tenant.

test("a logged-in player sees their email on their profile", async ({
  page,
  context,
}) => {
  const email = `${uniqueName("e2e")}@example.com`;
  const user = await seedUser({ name: uniqueName("e2elog"), email });
  await addSessionCookie(context, user.id);

  const profile = new ProfilePage(page);
  await profile.goto();

  await expect(profile.email(email)).toBeVisible();
});

test("a logged-in player who logs out is logged out", async ({
  page,
  context,
}) => {
  const email = `${uniqueName("e2e")}@example.com`;
  const user = await seedUser({ name: uniqueName("e2eout"), email });
  await addSessionCookie(context, user.id);
  const profile = new ProfilePage(page);
  await profile.goto();

  await profile.logoutButton.click();

  await expect(profile.loginLink).toBeVisible();
});
