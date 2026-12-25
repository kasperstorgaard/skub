// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getLevelPuzzleSolution,
  getLevelStartMoves,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { encodeMoves } from "../../../game/strings.ts";
import { SolutionPage } from "./solution-page.ts";
import { SolutionsPage } from "./solutions-page.ts";

test("a player's solve is on the solutions page", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2ellie") });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });

  const solutions = new SolutionsPage(page);
  await solutions.goto("karla");

  await expect(solutions.ownSolve(user.name)).toBeVisible();
});

test("a level tab lists the solves at that level", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eeasy") });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "alba",
    userId: user.id,
    name: user.name,
    level: "easy",
    moves: await getLevelPuzzleSolution("alba", "easy"),
  });
  const solutions = new SolutionsPage(page);
  await solutions.goto("alba");

  await solutions.levelTab("Easy").click();

  await expect(solutions.ownSolve(user.name)).toBeVisible();
});

test("an old Flash tab link lands on a level tab", async ({ page }) => {
  const solutions = new SolutionsPage(page);

  await solutions.goto("alba", "?variant=flash");

  await expect(page).toHaveURL(/\/puzzles\/alba\/solutions\?level=easy$/);
});

test("Watch opens a solution's replay", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2ewatcher") });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });
  const solutions = new SolutionsPage(page);
  await solutions.goto("karla");

  await solutions.watchFirst.click();

  await expect(page).toHaveURL(/\/puzzles\/karla\/solutions\/.+/);
});

test("a replay shows who solved the puzzle and in how many moves", async ({
  page,
}) => {
  const user = await seedUser({ name: uniqueName("e2ewatch") });
  const moves = await getPuzzleSolution("karla");
  const solution = await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves,
  });
  const solutionPage = new SolutionPage(page);

  await solutionPage.goto("karla", solution.id);

  await expect(solutionPage.heading).toContainText(`Solution by ${user.name}`);
  await expect(
    solutionPage.moveScore(moves.length, moves.length),
  ).toBeVisible();
});

test("a lower level's replay counts the moves from its start", async ({
  page,
}) => {
  const user = await seedUser({ name: uniqueName("e2elower") });
  const moves = await getLevelPuzzleSolution("alba", "easy");
  const solution = await seedSolution({
    puzzleSlug: "alba",
    userId: user.id,
    name: user.name,
    level: "easy",
    moves,
  });
  const solutionPage = new SolutionPage(page);

  await solutionPage.goto("alba", solution.id);

  await expect(
    solutionPage.moveScore(moves.length, moves.length),
  ).toBeVisible();
});

test("an old replay link with the whole solve still shows the solve", async ({
  page,
}) => {
  const user = await seedUser({ name: uniqueName("e2eoldlink") });
  const moves = await getLevelPuzzleSolution("alba", "easy");
  const solution = await seedSolution({
    puzzleSlug: "alba",
    userId: user.id,
    name: user.name,
    level: "easy",
    moves,
  });
  const whole = [...(await getLevelStartMoves("alba", "easy")), ...moves];
  const solutionPage = new SolutionPage(page);

  await solutionPage.goto("alba", solution.id, `?moves=${encodeMoves(whole)}`);

  await expect(
    solutionPage.moveScore(moves.length, moves.length),
  ).toBeVisible();
});

test("a replay's Watch again links to the replay itself", async ({ page }) => {
  const user = await seedUser({ name: uniqueName("e2eagain") });
  const solution = await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });
  const solutionPage = new SolutionPage(page);

  await solutionPage.goto("karla", solution.id);

  await expect(solutionPage.watchAgain).toHaveAttribute(
    "href",
    new RegExp(`/puzzles/karla/solutions/${solution.id}\\?level=easy&moves=`),
  );
});
