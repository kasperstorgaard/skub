import { PuzzlePage } from "./puzzle-page.ts";
import { expect, setup } from "#/e2e/base.ts";

Deno.test("a player rates a puzzle and is thanked", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2efee" });
    const puzzlePage = await new PuzzlePage(page).goto("karla");

    await puzzlePage.sendFeedbackLink.click();
    await expect(puzzlePage.feedbackDialog.heading).toHaveText(/How was/);
    await puzzlePage.feedbackDialog.pickDifficulty("Just right");
    await puzzlePage.feedbackDialog.send();

    await expect(puzzlePage.feedbackDialog.heading).toHaveText("Thanks!");
  } finally {
    await teardown();
  }
});

Deno.test("without js - a player rates a puzzle and is thanked", async () => {
  const { page, asUser, teardown } = await setup({ javaScriptEnabled: false });
  try {
    await asUser({ name: "e2efen" });
    const puzzlePage = await new PuzzlePage(page).goto("karla");

    await puzzlePage.sendFeedbackLink.click();
    await puzzlePage.feedbackDialog.pickDifficulty("Just right");
    await puzzlePage.feedbackDialog.send();

    await expect(puzzlePage.feedbackDialog.heading).toHaveText("Thanks!");
  } finally {
    await teardown();
  }
});
