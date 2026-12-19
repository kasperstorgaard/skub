// deno-lint-ignore-file skub-imports/use-hash-alias
import { SolutionPage } from "../[solutionId]/_e2e/solution-page.ts";
import { SolutionsPage } from "./solutions-page.ts";
import { expect, setup } from "#/e2e/base.ts";
import { solvePuzzle } from "#/e2e/helpers.ts";

const moves = await solvePuzzle("karla");

Deno.test("solutions page — shows a player's solve and links to replay", async () => {
  const { page, asUser, addSolution, teardown } = await setup();
  try {
    const user = await asUser({ name: "e2ellie" });
    await addSolution({ puzzleSlug: "karla", moves });

    const solutionsPage = await new SolutionsPage(page).goto("karla");
    await expect(solutionsPage.ownSolve(user.name)).toBeVisible();

    // Verify the Watch link navigates to a solution page
    await solutionsPage.clickWatchFirst();
    await expect(page).toHaveURL(/\/puzzles\/karla\/solutions\/.+/);
  } finally {
    await teardown();
  }
});

Deno.test("replay — shows who solved the puzzle and in how many moves", async () => {
  const { page, asUser, addSolution, teardown } = await setup();
  try {
    const user = await asUser({ name: "e2ewatch" });
    const solution = await addSolution({ puzzleSlug: "karla", moves });

    const solutionPage = await new SolutionPage(page).goto(
      "karla",
      solution.id,
    );
    await expect(solutionPage.heading).toContainText(
      `Solution by ${user.name}`,
    );
    await expect(solutionPage.moveScore(moves.length, moves.length))
      .toBeVisible();
  } finally {
    await teardown();
  }
});
