// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addFlashCookie,
  addUserCookie,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { PuzzlePage } from "./puzzle-page.ts";

test("a named player saves a solve through portals without JS @nojs-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eulla") });
  await addUserCookie(context, user.id);
  const moves = await getPuzzleSolution("ulla");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("ulla");

  await puzzle.solveByClicking(moves);
  await puzzle.saveSolve();

  // A reload of the solved board celebrates instead of offering to save again.
  await page.reload();
  await expect(puzzle.seeSolutionsLink).toBeVisible();
});

test("a new player's solve lands on the solved board @nojs-only", async ({
  page,
}) => {
  const moves = await getPuzzleSolution("brian");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("brian");
  await puzzle.solveByClicking(moves);

  await puzzle.submitName(uniqueName("e2eleanor"));

  // The solved board stays in the URL, now celebrating: no name form again.
  await expect(puzzle.seeSolutionsLink).toBeVisible();
});

test("a duplicate solve lands on the solved board @nojs-only", async ({
  page,
}) => {
  const first = await seedUser({ name: uniqueName("e2ebbe") });
  const moves = await getPuzzleSolution("laerke");
  await seedSolution({
    puzzleSlug: "laerke",
    userId: first.id,
    name: first.name,
    moves,
  });
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("laerke");
  await puzzle.solveByClicking(moves);

  await puzzle.submitName(uniqueName("e2ebbe"));

  await expect(page).toHaveURL(/\/puzzles\/laerke\?moves=/);
});

test("a returning player who solves a puzzle sees the celebration dialog @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eliza") });
  await addUserCookie(context, user.id);
  const moves = await getPuzzleSolution("karla");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("karla");

  await puzzle.solveByClicking(moves);

  await expect(puzzle.seeSolutionsLink).toBeVisible();
});

test("a returning player sees the celebration dialog when submitting a duplicate solve @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2ebbe") });
  await addUserCookie(context, user.id);
  const moves = await getPuzzleSolution("laerke");
  await seedSolution({
    puzzleSlug: "laerke",
    userId: user.id,
    name: user.name,
    moves,
  });
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("laerke");

  await puzzle.solveByClicking(moves);

  await expect(puzzle.seeSolutionsLink).toBeVisible();
});

test("a new player who solves a puzzle using the keyboard is prompted to save their solve @js-only", async ({
  page,
}) => {
  const moves = await getPuzzleSolution("jurgen");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("jurgen");

  await puzzle.solveByKeyboard(moves);

  await expect(puzzle.nameHeading).toBeVisible();
});

test("a puzzle shows its title, and an error for moves that don't play", async ({
  page,
}) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoWithMoves("ulla", "garbage");

  await expect(puzzle.heading).toBeVisible();
  await expect(puzzle.error).toBeVisible();
});

// The image is plain SVG, so it serves with and without JS.
test("a puzzle page advertises its share image, an SVG of the puzzle", async ({
  page,
}) => {
  await new PuzzlePage(page).goto("karla");
  /* oxlint-disable skub/e2e-role-locators -- a meta tag has no role */
  const url =
    (await page.locator('meta[property="og:image"]').getAttribute("content")) ??
    "";
  /* oxlint-enable skub/e2e-role-locators */

  // The page's own origin, so a preview run reads the preview's image.
  const response = await page.request.get(new URL(url).pathname);

  expect(response.url()).toMatch(/\/puzzles\/karla\/og-image$/);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");
});

// The celebration is server-rendered and the link plain, so it runs with and without JS.
test("a beginner's first solve offers Play one more, which opens the next onboarding puzzle", async ({
  page,
  context,
}) => {
  const user = await seedUser({
    name: uniqueName("e2enna"),
    skillLevel: "beginner",
  });
  await addUserCookie(context, user.id);
  const moves = await getPuzzleSolution("lars");
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoSolved("lars", moves);
  // Saved through the app: a seeded solve reaches the progress cookie late
  await puzzle.saveSolve();

  await puzzle.playOneMoreLink.click();

  await expect(page).toHaveURL(/\/puzzles\/lone$/);
});

// A form post and 303s, so it runs with and without JS.
test("a Regular board link opened with Flash on stays on the Regular board", async ({
  page,
  context,
}) => {
  await addFlashCookie(context, "alice");
  const [firstMove] = await getPuzzleSolution("alice");
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoWithPlayed("alice", [firstMove]);

  await expect(puzzle.flashSwitch).not.toBeChecked();
});

test("a player with Flash on lands on the Flash board", async ({
  page,
  context,
}) => {
  await addFlashCookie(context, "alice");
  const puzzle = new PuzzlePage(page);

  await puzzle.goto("alice");

  await expect(puzzle.flashSwitch).toBeChecked();
});

test("turning Flash on lands on the Flash board", async ({ page }) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");

  await puzzle.flashSwitch.click();

  await expect(puzzle.flashSwitch).toBeChecked();
});
