// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, type Page, test } from "@playwright/test";

import { ProfilePage } from "../src/pages/_e2e/profile-page.ts";
import { PuzzlePage } from "../src/pages/puzzles/_e2e/puzzle-page.ts";
import { SolutionsPage } from "../src/pages/puzzles/_e2e/solutions-page.ts";
import {
  addSessionCookie,
  addUserCookie,
  getAuthoredLevel,
  getLatestPuzzleSlug,
  getPuzzleSolution,
  getReleasedPuzzleSlugs,
  seedUser,
  uniqueName,
} from "./helpers.ts";
import { encodeMoves } from "@/game/strings.ts";
import { getPuzzleFileHref } from "@/lib/offline.ts";

// The service worker needs JS, so these have no no-JS twins.

/** The first visit: in charge only once it has stored the offline page. */
async function visitHome(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
}

/** A first visit that has kept a puzzle's file, which nothing on the page shows. */
async function visitHomeAndKeep(page: Page, slug: string) {
  await visitHome(page);
  await expect
    .poll(
      () =>
        page.evaluate(
          async (href) => !!(await caches.match(href)),
          getPuzzleFileHref(slug),
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
}

test("@offline a visitor who goes offline plays the daily puzzle", async ({
  page,
  context,
}) => {
  const slug = await getLatestPuzzleSlug();
  const [move] = await getPuzzleSolution(slug);
  await visitHomeAndKeep(page, slug);

  await context.setOffline(true);
  await page.getByRole("link", { name: /Daily puzzle/ }).click();
  await new PuzzlePage(page).solveByClicking([move]);

  const [, { x, y }] = move;
  await expect(
    page.getByRole("link", {
      name: new RegExp(`^(puck|blocker) at ${x},${y}$`),
    }),
  ).toBeVisible();
});

test("@offline a puzzle URL opened offline shows the board its moves leave", async ({
  page,
  context,
}) => {
  const slug = await getLatestPuzzleSlug();
  // Short of solved, which would ask for a name over the board
  const moves = (await getPuzzleSolution(slug)).slice(0, -1);
  await visitHomeAndKeep(page, slug);

  await context.setOffline(true);
  await page.goto(`/puzzles/${slug}?moves=${encodeMoves(moves)}`);

  const [, { x, y }] = moves.at(-1)!;
  await expect(
    page.getByRole("link", {
      name: new RegExp(`^(puck|blocker) at ${x},${y}$`),
    }),
  ).toBeVisible();
});

test("@offline an earlier puzzle opens offline after a while on a page", async ({
  page,
  context,
}) => {
  const [, yesterdays] = await getReleasedPuzzleSlugs();
  await visitHomeAndKeep(page, yesterdays);

  await context.setOffline(true);
  await page.goto(`/puzzles/${yesterdays}`);

  await expect(page.getByRole("link", { name: /^puck at / })).toBeVisible();
});

test("@offline back from an earlier puzzle goes home offline", async ({
  page,
  context,
}) => {
  const [, yesterdays] = await getReleasedPuzzleSlugs();
  await visitHome(page);
  // The server's puzzle page, loaded before the connection goes
  await new PuzzlePage(page).goto(yesterdays);
  await context.setOffline(true);

  await page.getByRole("link", { name: "Go to home" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: /Daily puzzle/ })).toBeVisible();
});

test("@offline a visitor who goes offline is told so where nothing is kept", async ({
  page,
  context,
}) => {
  await visitHome(page);

  await context.setOffline(true);
  await page.goto("/highscore");

  await expect(page.getByRole("dialog")).toContainText("You're offline");
  await expect(page).toHaveURL(/\/highscore$/);
});

test("@offline a link tapped offline opens a dialog over the page", async ({
  page,
  context,
}) => {
  await visitHome(page);
  await context.setOffline(true);
  // The header's button shows once the links are guarded
  await expect(page.getByRole("button", { name: "Offline" })).toBeVisible();

  await page.getByRole("link", { name: "All puzzles" }).click();

  await expect(page.getByRole("dialog")).toContainText("You're offline");
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "No thanks" }).click();

  await expect(page.getByRole("dialog")).toContainText("You're offline");
  await expect(page).toHaveURL(/\/$/);

  await context.setOffline(false);

  await expect(page.getByRole("link", { name: "High score" })).toBeVisible();
});

test("@offline Home opens offline, and today's puzzle from it", async ({
  page,
  context,
}) => {
  await visitHomeAndKeep(page, await getLatestPuzzleSlug());
  await context.setOffline(true);

  await page.reload();
  await expect(page.getByRole("button", { name: "Offline" })).toBeVisible();
  await page.getByRole("link", { name: /Daily puzzle/ }).click();

  await expect(page.getByRole("link", { name: /^puck at / })).toBeVisible();
});

test("@offline the puzzle offered offline opens", async ({ page, context }) => {
  // The daily is saved last, so its file means the rest of the set is there
  await visitHomeAndKeep(page, await getLatestPuzzleSlug());
  await context.setOffline(true);
  await page.goto("/highscore");

  await page.getByRole("link", { name: "Play a puzzle" }).click();

  await expect(page.getByRole("link", { name: /^puck at / })).toBeVisible();
});

test("@offline the offline dialog counts a solve made online", async ({
  page,
  context,
}) => {
  const player = await seedUser({
    name: uniqueName("offlinecount"),
    tutorialDone: true,
  });
  await addUserCookie(context, player.id);
  const slug = await getLatestPuzzleSlug();
  await visitHomeAndKeep(page, slug);
  const puzzle = new PuzzlePage(page);
  await puzzle.goto(slug);
  await puzzle.solveByClicking(await getPuzzleSolution(slug));
  await expect(puzzle.seeSolutionsLink).toBeVisible();
  await page.goto("/");
  // Refreshed in the background, which nothing on the page shows
  await expect
    .poll(() =>
      page.evaluate(async () => (await caches.match("/api/puzzles"))?.text()),
    )
    .toContain(`"solved":{"${slug}"`);

  await context.setOffline(true);
  await page.goto("/highscore");

  await expect(page.getByRole("dialog")).toContainText(", 1 solved.");
});

test("@offline a solve made offline is celebrated once back online", async ({
  page,
  context,
}) => {
  const player = await seedUser({
    name: uniqueName("offline"),
    tutorialDone: true,
  });
  await addUserCookie(context, player.id);
  const slug = await getLatestPuzzleSlug();
  const solution = await getPuzzleSolution(slug);
  await visitHome(page);
  // The server's puzzle page, loaded before the connection goes
  const puzzle = new PuzzlePage(page);
  await puzzle.goto(slug);
  await context.setOffline(true);
  await puzzle.solveByClicking(solution);
  await expect(page.getByRole("dialog")).toContainText("Saved on this device");

  await context.setOffline(false);
  await puzzle.seeSolutionsLink.click();

  await expect(new SolutionsPage(page).ownSolve(player.name)).toBeVisible();
});

test("@offline a new player names themselves offline and is on the solutions page under that name", async ({
  page,
  context,
}) => {
  const slug = await getLatestPuzzleSlug();
  await visitHomeAndKeep(page, slug);
  await context.setOffline(true);
  await page.goto(`/puzzles/${slug}?level=${await getAuthoredLevel(slug)}`);
  const puzzle = new PuzzlePage(page);
  await puzzle.solveByClicking(await getPuzzleSolution(slug));
  const name = uniqueName("newoff");
  await puzzle.submitName(name);
  await expect(page.getByRole("dialog")).toContainText("Saved on this device");

  await context.setOffline(false);
  await puzzle.seeSolutionsLink.click();

  await expect(new SolutionsPage(page).ownSolve(name)).toBeVisible();
});

test("@offline a hint used offline is still used after a reload", async ({
  page,
  context,
}) => {
  const slug = await getLatestPuzzleSlug();
  await visitHomeAndKeep(page, slug);
  await context.setOffline(true);
  const puzzle = new PuzzlePage(page);
  // Easy starts where the puzzle's starts end, so the hint is searched for
  await page.goto(`/puzzles/${slug}?level=easy`);
  await puzzle.hintButton.click();
  // The answer holds for a few seconds before it shows
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Got it" })
    .click({ timeout: 15_000 });

  await puzzle.goto(slug);

  await expect(puzzle.hintButton).toHaveAccessibleName("Hint used");
});

test("@offline the offline dialog says a solve is waiting to be sent", async ({
  page,
  context,
}) => {
  const player = await seedUser({
    name: uniqueName("offlinehome"),
    tutorialDone: true,
  });
  await addUserCookie(context, player.id);
  const slug = await getLatestPuzzleSlug();
  await visitHomeAndKeep(page, slug);
  await context.setOffline(true);
  await page.goto(`/puzzles/${slug}?level=${await getAuthoredLevel(slug)}`);
  await new PuzzlePage(page).solveByClicking(await getPuzzleSolution(slug));
  await expect(page.getByRole("dialog")).toContainText("Saved on this device");

  await page.goto("/highscore");

  await expect(page.getByRole("dialog")).toContainText(
    "1 solve will be sent when you're back online.",
  );
});

test("@offline logging out offline stays on the profile", async ({
  page,
  context,
}) => {
  const name = uniqueName("offlineout");
  const player = await seedUser({ name, email: `${name}@example.com` });
  await addSessionCookie(context, player.id);
  await visitHome(page);
  const profile = new ProfilePage(page);
  await profile.goto();
  await context.setOffline(true);
  await expect(page.getByRole("button", { name: "Offline" })).toBeVisible();

  await profile.logoutButton.click();

  await expect(page.getByRole("dialog")).toContainText("You're offline");
  await expect(page).toHaveURL(/\/profile$/);
});
