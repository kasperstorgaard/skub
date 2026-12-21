import { HomePage } from "./home-page.ts";
import { expect, setup } from "#/e2e/base.ts";

Deno.test("a new visitor declines tracking and the banner stays away", async () => {
  const { page, teardown } = await setup();
  try {
    const homePage = await new HomePage(page).goto();

    await homePage.cookieBanner.decline();

    await expect(homePage.heading).toBeVisible();
    await expect(homePage.cookieBanner.heading).toBeHidden();
  } finally {
    await teardown();
  }
});

Deno.test("without js - a new visitor declines tracking and the banner stays away", async () => {
  const { page, teardown } = await setup({
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  try {
    const homePage = await new HomePage(page).goto();

    await homePage.cookieBanner.decline();

    await expect(homePage.heading).toBeVisible();
    await expect(homePage.cookieBanner.heading).toBeHidden();
  } finally {
    await teardown();
  }
});

Deno.test("a new visitor reads the cookie policy from the banner", async () => {
  const { page, teardown } = await setup();
  try {
    const homePage = await new HomePage(page).goto();

    await homePage.cookieBanner.policyLink.click();

    await expect(
      page.getByRole("heading", { name: "Cookie policy" }),
    ).toBeVisible();
  } finally {
    await teardown();
  }
});
