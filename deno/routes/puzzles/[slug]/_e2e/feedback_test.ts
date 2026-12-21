import { PuzzlePage } from "./puzzle-page.ts";
import { expect, setup } from "#/e2e/base.ts";
import { solvePuzzle } from "#/e2e/helpers.ts";

Deno.test("a player rates a puzzle and is thanked", async () => {
  const { page, asUser, addSolution, teardown } = await setup();
  try {
    await asUser({ name: "e2efee" });
    await addSolution({
      puzzleSlug: "karla",
      moves: await solvePuzzle("karla"),
    });
    const puzzlePage = await new PuzzlePage(page).gotoSolutions("karla");

    await puzzlePage.rateItLink.click();
    await expect(puzzlePage.feedbackDialog.heading).toHaveText(/How was/);
    await puzzlePage.feedbackDialog.pickDifficulty("Just right");
    await puzzlePage.feedbackDialog.send();

    await expect(puzzlePage.feedbackDialog.heading).toHaveText("Thanks!");
  } finally {
    await teardown();
  }
});

Deno.test("without js - a player rates a puzzle and is thanked", async () => {
  const { page, asUser, addSolution, teardown } = await setup({
    javaScriptEnabled: false,
  });
  try {
    await asUser({ name: "e2efen" });
    await addSolution({
      puzzleSlug: "karla",
      moves: await solvePuzzle("karla"),
    });
    const puzzlePage = await new PuzzlePage(page).gotoSolutions("karla");

    await puzzlePage.rateItLink.click();
    await puzzlePage.feedbackDialog.pickDifficulty("Just right");
    await puzzlePage.feedbackDialog.send();

    await expect(puzzlePage.feedbackDialog.heading).toHaveText("Thanks!");
  } finally {
    await teardown();
  }
});
