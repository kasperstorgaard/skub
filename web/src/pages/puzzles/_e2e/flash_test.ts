// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addFlashCookie,
  addFlashExplainedCookie,
  addUserCookie,
  getLevelPuzzleSolution,
  getPuzzleSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { PuzzlePage } from "./puzzle-page.ts";
import { SolutionsPage } from "./solutions-page.ts";

// Forms, links and 303s, so these run with and without JS.
// Flash lands on the level its start maps to: easy for alice.
test("a player solves a puzzle with Flash", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2eflash") });
  await addUserCookie(context, user.id);
  const moves = await getLevelPuzzleSolution("alice", "easy");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");
  await puzzle.turnOnFlash();

  await puzzle.solveByClicking(moves);

  await expect(puzzle.dialogHeading).toBeVisible();
});

// Without JS the solve is saved through a form first; the link is the same.
test("a Flash solver finds their solve on the solutions page @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2efie") });
  await addUserCookie(context, user.id);
  const moves = await getLevelPuzzleSolution("alice", "easy");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");
  await puzzle.turnOnFlash();
  await puzzle.solveByClicking(moves);
  await puzzle.seeSolutionsLink.click();

  const solutions = new SolutionsPage(page);

  await expect(solutions.ownSolve(user.name)).toBeVisible();
});

test("turning Flash on from its dialog lands on the Flash board", async ({
  page,
}) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");

  await puzzle.turnOnFlash();

  await expect(puzzle.flashOnLink).toBeVisible();
});

test("Not now closes the Flash dialog and leaves Flash off", async ({
  page,
}) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");
  await puzzle.flashSwitch.click();

  await puzzle.flashDialog.getByRole("button", { name: "Not now" }).click();

  await expect(puzzle.flashDialog).toBeHidden();
  await expect(puzzle.flashSwitch).toBeVisible();
});

test("a player who has answered the Flash dialog turns Flash on from the switch", async ({
  page,
  context,
}) => {
  await addFlashExplainedCookie(context);
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");

  await puzzle.flashSwitch.click();

  await expect(puzzle.flashOnLink).toBeVisible();
});

test("the lit Flash tool explains Flash, and Got it closes the dialog", async ({
  page,
  context,
}) => {
  await addFlashCookie(context, "alice");
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("alice");
  await puzzle.flashOnLink.click();

  await puzzle.flashDialog.getByRole("link", { name: "Got it" }).click();

  await expect(puzzle.flashDialog).toBeHidden();
});

test("a Regular board link opened with Flash on stays on the Regular board", async ({
  page,
  context,
}) => {
  await addFlashCookie(context, "alice");
  const [firstMove] = await getPuzzleSolution("alice");
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoWithPlayed("alice", [firstMove]);

  await expect(puzzle.flashSwitch).toBeVisible();
});

test("a player with Flash on lands on the Flash board", async ({
  page,
  context,
}) => {
  await addFlashCookie(context, "alice");
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoBare("alice");

  await expect(puzzle.flashOnLink).toBeVisible();
});

// Sixteen moves back and forth: twice the shortest solution, stuck on arrival.
test("a stuck player is offered Flash @js-only", async ({ page, context }) => {
  const user = await seedUser({
    name: uniqueName("e2enudge"),
    skillLevel: "beginner",
  });
  await addUserCookie(context, user.id);
  const puzzle = new PuzzlePage(page);

  await puzzle.gotoWithMoves(
    "alice",
    "G4H4-G4-H4-G4-H4-G4-H4-G4-H4-G4-H4-G4-H4-G4-H4-G4",
  );

  await expect(puzzle.flashNudgeLink).toBeVisible();
});

test("the Flash dialog opens as a modal @js-only", async ({ page }) => {
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("alice");
  await puzzle.flashSwitch.click();

  await expect
    .poll(() => puzzle.flashDialog.evaluate((el) => el.matches(":modal")))
    .toBe(true);
});
