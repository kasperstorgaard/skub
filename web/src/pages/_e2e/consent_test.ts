import { expect, test } from "@playwright/test";

import { HomePage } from "./home-page.ts";

test("a new visitor declines tracking and the banner stays away @js-only", async ({
  page,
}) => {
  const homePage = new HomePage(page);
  await homePage.goto();

  await homePage.cookieBanner.decline();

  await page.reload();

  await expect(homePage.cookieBanner.heading).toBeHidden();
});

test("without js - a new visitor declines tracking and the banner stays away @nojs-only", async ({
  page,
}) => {
  const homePage = new HomePage(page);
  await homePage.goto();

  await homePage.cookieBanner.decline();

  await page.reload();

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
