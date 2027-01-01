// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getPuzzleSolution,
  getReleasedPuzzleSlugs,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../e2e/helpers.ts";
import { LAUNCH_LETTER_LAST_DAY } from "../../game/home-state.ts";
import { HomePage } from "./home-page.ts";

test("the daily puzzle link goes to a puzzle", async ({ page }) => {
  const home = new HomePage(page);
  await home.goto();

  await expect(home.dailyPuzzleLink).toHaveAttribute(
    "href",
    /^\/puzzles\/[^/]+$/,
  );
});

test("the tutorial link navigates to the tutorial for a new player", async ({
  page,
}) => {
  const home = new HomePage(page);
  await home.goto();

  await home.newHereLink.click();

  await expect(page).toHaveURL(/\/puzzles\/tutorial/);
});

test("a player's theme paints the page", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2ethe"), theme: "dracula" });
  await addUserCookie(context, user.id);

  const home = new HomePage(page);
  await home.goto();

  // oxlint-disable-next-line skub/e2e-role-locators -- the page surface is the root element, which has no role
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    "rgb(40, 42, 54)",
  );
});

test("a player who finished the tutorial is offered the starter puzzle", async ({
  page,
  context,
}) => {
  const user = await seedUser({
    name: uniqueName("e2emil"),
    tutorialDone: true,
  });
  await addUserCookie(context, user.id);

  const home = new HomePage(page);
  await home.goto();

  await expect(home.starterPuzzleLink).toBeVisible();
});

test("a player who solved the starter puzzle is offered a quick one", async ({
  page,
  context,
}) => {
  const user = await seedUser({
    name: uniqueName("e2ene"),
    tutorialDone: true,
  });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "lars",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("lars"),
  });

  const home = new HomePage(page);
  await home.goto();

  await expect(home.quickPuzzleLink).toBeVisible();
});

test("Shuffle shows a different random puzzle", async ({ page, context }) => {
  const user = await seedUser({
    name: uniqueName("e2eshu"),
    tutorialDone: true,
  });
  await addUserCookie(context, user.id);
  // Past the starter puzzles, so the second card is a random one
  const [slug] = await getReleasedPuzzleSlugs();
  await seedSolution({
    puzzleSlug: slug,
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution(slug),
  });

  const home = new HomePage(page);
  await home.goto();
  const first = await home.randomPuzzleLink.getAttribute("href");

  await home.shuffleLink.click();

  await expect(home.randomPuzzleLink).toHaveAttribute(
    "href",
    new RegExp(`^/puzzles/(?!${first!.split("/").pop()}$)[^/]+$`),
  );
});

test("the stats show the streak after solving several dailies", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2estrid") });
  await addUserCookie(context, user.id);
  const slugs = (await getReleasedPuzzleSlugs()).slice(0, 3);
  await Promise.all(
    slugs.map(async (slug) =>
      seedSolution({
        puzzleSlug: slug,
        userId: user.id,
        name: user.name,
        moves: await getPuzzleSolution(slug),
      }),
    ),
  );

  const home = new HomePage(page);
  await home.goto();

  await expect(home.streak).toHaveText(/^3\s*Streak$/);
});

test("a returning player closes the launch banner and it stays away", async ({
  page,
  context,
}) => {
  test.skip(
    new Date().toISOString().slice(0, 10) > LAUNCH_LETTER_LAST_DAY,
    "The launch letter is over",
  );
  const user = await seedUser({ name: uniqueName("e2elau") });
  await addUserCookie(context, user.id, { launchBanner: true });

  const home = new HomePage(page);
  await home.goto();

  await home.launchBanner.dismiss();

  // oxlint-disable-next-line skub/e2e-no-negative-matchers -- the outcome is the banner leaving
  await expect(home.launchBanner.heading).toBeHidden();
});
