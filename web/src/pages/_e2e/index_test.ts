import { expect, test } from "@playwright/test";

import { IndexPage } from "./index-page.ts";

test("front page shows Skub and a link to today's puzzle", async ({ page }) => {
  const index = new IndexPage(page);
  await index.goto();

  await expect(index.heading).toBeVisible();
  await expect(index.puzzleLink).toHaveAttribute("href", /^\/puzzles\//);
});
