import { expect, test } from "@playwright/test";

import { HomePage } from "./home-page.ts";

test("a new visitor declines tracking and the banner stays away", async ({
  page,
}) => {
  const homePage = new HomePage(page);
  await homePage.goto();

  await homePage.cookieBanner.decline();

  // oxlint-disable-next-line skub/e2e-no-negative-matchers -- the outcome is the banner leaving
  await expect(homePage.cookieBanner.heading).toBeHidden();
});

test("a new visitor reads the cookie policy from the banner @js-only", async ({
  page,
}) => {
  const homePage = new HomePage(page);
  await homePage.goto();

  await homePage.cookieBanner.policyLink.click();

  await expect(
    page.getByRole("heading", { name: "Cookie policy" }),
  ).toBeVisible();
});
