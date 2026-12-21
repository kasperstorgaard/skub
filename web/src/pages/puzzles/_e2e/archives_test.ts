import { expect, test } from "@playwright/test";

import { ArchivesPage } from "./archives-page.ts";

test("a player opens the selected day's puzzle from the calendar @desktop-only", async ({
  page,
}) => {
  const archives = new ArchivesPage(page);
  await archives.goto();
  await archives.puzzleDays.first().click();
  await archives.selectedPuzzleLink.click();

  await expect(page).toHaveURL(/\/puzzles\/[^/]+$/);
});

test("a player opens a day's puzzle from the card row @mobile-only", async ({
  page,
}) => {
  const archives = new ArchivesPage(page);
  await archives.goto();
  await archives.todaysCard.click();

  await expect(page).toHaveURL(/\/puzzles\/[^/]+$/);
});

test("the previous month link shows that month @desktop-only", async ({
  page,
}) => {
  const archives = new ArchivesPage(page);
  await archives.goto();
  await archives.previousMonthLink.click();

  const lastMonth = Temporal.Now.plainDateISO()
    .subtract({ months: 1 })
    .toLocaleString("en", { month: "long" });
  await expect(archives.heading).toHaveText(new RegExp(`^${lastMonth}`));
});
