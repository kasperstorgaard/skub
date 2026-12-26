// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, type Page, test } from "@playwright/test";

import { encodeMoves } from "@/game/strings.ts";
import { TUTORIAL_PATH, TUTORIAL_SOLUTION } from "@/game/tutorial.ts";

// The service worker needs JS, so these have no no-JS twins.

/** The first visit: in charge only once it has stored offline Home. */
async function visitHome(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
}

test("@offline a visitor who goes offline gets Home, marked offline, wherever they go", async ({
  page,
  context,
}) => {
  await visitHome(page);

  await context.setOffline(true);
  await page.goto("/highscore");

  await expect(page.getByRole("status")).toHaveText(
    "You're offline. Other pages need a connection.",
  );
  await expect(page.getByRole("link", { name: "All puzzles" })).toBeVisible();
  await expect(page).toHaveURL(/\/highscore$/);
});

test("@offline offline Home follows what the player did last", async ({
  page,
  context,
}) => {
  await visitHome(page);

  await page.goto(`${TUTORIAL_PATH}?moves=${encodeMoves(TUTORIAL_SOLUTION)}`);
  await page.getByRole("button", { name: "I'm ready!" }).click();
  await expect(page).toHaveURL(/\/$/);
  // Refreshed in the background, which nothing on the page shows
  await page.waitForFunction(async () => {
    const copy = await caches.match("/?offline");
    return (await copy?.text())?.includes("Starter puzzle");
  });

  await context.setOffline(true);
  await page.goto("/highscore");

  await expect(page.getByRole("status")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Starter puzzle" }),
  ).toBeVisible();
});

test("@offline a form that can't be sent keeps the way back to its page", async ({
  page,
  context,
}) => {
  await visitHome(page);
  await page.goto("/highscore");

  await context.setOffline(true);
  await page.getByRole("button", { name: "No thanks" }).click();

  await expect(page).toHaveURL(/\/\?offline&return=.*highscore$/);
  await expect(page.getByRole("status")).toBeVisible();
});
