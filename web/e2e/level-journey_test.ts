// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import { PuzzlePage } from "../src/pages/puzzles/_e2e/puzzle-page.ts";

// A form and a 303, so this runs with and without JS.
test("a player's picked level opens the next puzzle", async ({
  page,
  context,
  baseURL,
}) => {
  // The banner would cover the dialog's Play
  await context.addCookies([
    { name: "tracking_id", value: "declined", url: baseURL! },
  ]);
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("alice");
  // alice tops out at medium
  await expect(puzzle.levelRadio("Hard")).toBeDisabled();
  await puzzle.levelRadio("Easy").check();
  await puzzle.rememberLevel.check();
  await puzzle.playButton.click();
  await expect(page).toHaveURL(/\/puzzles\/alice\?level=easy$/);

  await puzzle.gotoBare("laerke");

  await expect(page).toHaveURL(/\/puzzles\/laerke\?level=easy$/);
});

// A form and a 303, so this runs with and without JS.
test("a player who doesn't tick is asked again on the next puzzle", async ({
  page,
  context,
  baseURL,
}) => {
  // The banner would cover the dialog's Play
  await context.addCookies([
    { name: "tracking_id", value: "declined", url: baseURL! },
  ]);
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("alice");
  await puzzle.levelRadio("Easy").check();
  await puzzle.playButton.click();
  await expect(page).toHaveURL(/\/puzzles\/alice\?level=easy$/);

  await puzzle.gotoBare("laerke");

  await expect(puzzle.playButton).toBeVisible();
});
