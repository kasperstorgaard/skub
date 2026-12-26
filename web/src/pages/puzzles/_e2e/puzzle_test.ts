// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getLevelPuzzleSolution,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { PuzzlePage } from "./puzzle-page.ts";
import { SolutionsPage } from "./solutions-page.ts";

test("a new player sees the tutorial nudge on the puzzle page", async ({
  page,
}) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("karla");

  await expect(puzzle.tutorialNudge).toBeVisible();
});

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
  context,
  baseURL,
}) => {
  // The banner would cover the board's corner
  await context.addCookies([
    { name: "tracking_id", value: "declined", url: baseURL! },
  ]);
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

test("a player who solves a puzzle again in fewer moves finds that solve in the solutions @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eagnes") });
  await addUserCookie(context, user.id);
  const moves = await getPuzzleSolution("karla");
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoWithMoves("karla", "H6D6-H2H8-D6D5-H5-H8H6-D6");
  // Saved through the app: a seeded solve reaches the progress cookie late
  await puzzle.saveSolve();
  await puzzle.playAgainLink.click();

  await puzzle.solveByClicking(moves);
  await puzzle.seeSolutionsLink.click();

  const solutions = new SolutionsPage(page);
  await expect(solutions.ownPath(user.name, moves.length)).toBeVisible();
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
    tutorialDone: true,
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

// The save offer hides Play again; saving a lower level's solve lifts it.
test("a named player saves a solve on a lower level, and the offer is gone", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2elvl") });
  await addUserCookie(context, user.id);
  const moves = await getLevelPuzzleSolution("alba", "easy");
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoSolved("alba", moves, "easy");

  await puzzle.saveSolve();

  await expect(puzzle.playAgainLink).toBeVisible();
});

// A form, a 303 and a link, so this runs with and without JS.
test("a player picks a level before playing and lands on that board", async ({
  page,
}) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("alice");
  await puzzle.levelRadio("Easy").check();

  await puzzle.playButton.click();

  await expect(page).toHaveURL(/\/puzzles\/alice\?level=easy$/);
});

// A form and a 303, so this runs with and without JS.
test("a player who picks Hard with hard mode stays on hard", async ({
  page,
  context,
  baseURL,
}) => {
  // The banner would cover the dialog's Play
  await context.addCookies([
    { name: "tracking_id", value: "declined", url: baseURL! },
  ]);
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("laerke");
  await puzzle.levelRadio("Hard").check();
  await puzzle.hardModeCheckbox.check();
  await puzzle.playButton.click();

  // Only a stored hard mode sends the bare URL on
  await puzzle.gotoBare("laerke");

  await expect(page).toHaveURL(/\/puzzles\/laerke\?level=hard$/);
});

// A read redirect, so this runs with and without JS.
test("a player in hard mode opens a puzzle straight on hard", async ({
  page,
  context,
}) => {
  const user = await seedUser({
    name: uniqueName("e2ehard"),
    hardMode: true,
  });
  await addUserCookie(context, user.id);
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoBare("laerke");

  await expect(page).toHaveURL(/\/puzzles\/laerke\?level=hard$/);
});

// The move is a plain link, so this runs with and without JS.
test("a board opened on the bare URL names its level once played", async ({
  page,
  context,
  baseURL,
}) => {
  // The banner would cover the board's corner
  await context.addCookies([
    { name: "tracking_id", value: "declined", url: baseURL! },
  ]);
  const [firstMove] = await getPuzzleSolution("karla");
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("karla");

  await puzzle.solveByClicking([firstMove]);

  await expect(page).toHaveURL(/level=easy/);
});

// A read redirect, so this runs with and without JS.
test("an old link with moves lands on the authored level, moves kept", async ({
  page,
}) => {
  const [firstMove] = await getPuzzleSolution("karla");
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoWithPlayed("karla", [firstMove]);

  await expect(page).toHaveURL(/\/puzzles\/karla\?moves=[^&]+&level=easy$/);
});

// Alba's Flash leaves 6 moves: easy.
test("an old Flash link lands on its level, without its moves", async ({
  page,
}) => {
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoFlash("alba", "A1A2");

  await expect(page).toHaveURL(/\/puzzles\/alba\?level=easy$/);
});
