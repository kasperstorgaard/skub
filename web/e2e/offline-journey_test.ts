import { expect, test } from "@playwright/test";

// The service worker needs JS, so this one has no no-JS twin.
test("@js-only a visitor who goes offline gets Home, marked offline, wherever they go", async ({
  page,
  context,
}) => {
  await page.goto("/");
  // In charge only once it has stored offline Home
  await page.waitForFunction(() => navigator.serviceWorker.controller);

  await context.setOffline(true);
  await page.goto("/highscore");

  await expect(page.getByRole("status")).toHaveText(
    "You're offline. Other pages need a connection.",
  );
  await expect(page.getByRole("link", { name: "All puzzles" })).toBeVisible();
  await expect(page).toHaveURL(/\/highscore$/);
});
