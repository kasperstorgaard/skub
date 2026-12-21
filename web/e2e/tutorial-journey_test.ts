// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import { TutorialPage } from "../src/pages/puzzles/_e2e/tutorial-page.ts";
import { getPuzzleSolution } from "./helpers.ts";

test("a new player solves the tutorial and is ready", async ({ page }) => {
  const tutorial = new TutorialPage(page);
  await tutorial.goto();

  await expect(tutorial.welcomeHeading).toBeVisible();
  await tutorial.clickNext();

  await expect(tutorial.piecesHeading).toBeVisible();
  await tutorial.clickTryIt();

  await tutorial.solveByClicking(await getPuzzleSolution("tutorial"));

  await expect(tutorial.solvedHeading).toBeVisible();
  await tutorial.clickImReady();

  await expect(page).toHaveURL(/\/$/);
});

test("a new player watches the replay instead of solving", async ({ page }) => {
  const tutorial = new TutorialPage(page);
  await tutorial.goto();

  await expect(tutorial.welcomeHeading).toBeVisible();
  await tutorial.clickNext();

  await expect(tutorial.piecesHeading).toBeVisible();
  await tutorial.clickTryIt();

  // "Try it" closes the dialog and enters solve mode, showing "Show me"
  await tutorial.clickShowMe();

  // The dialog fades in after the replay's moves have played
  await expect(tutorial.solutionHeading).toBeVisible({ timeout: 10_000 });
  await tutorial.clickImReady();

  await expect(page).toHaveURL(/\/$/);
});
