import { PuzzlePage } from "./puzzle-page.ts";
import { expect, setup } from "#/e2e/base.ts";
import { solvePuzzle } from "#/e2e/helpers.ts";

Deno.test("a player who asks for a hint sees the move to make", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2ehal" });
    const [firstMove] = await solvePuzzle("karla");
    const puzzlePage = await new PuzzlePage(page).goto("karla");

    await puzzlePage.hintButton.click();

    // The answer holds for a few seconds before it shows
    await expect(puzzlePage.hintedMove(firstMove)).toBeVisible({
      timeout: 15_000,
    });
  } finally {
    await teardown();
  }
});

Deno.test("a player who has had their hint can't ask for another", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2ehoa" });
    const puzzlePage = await new PuzzlePage(page).goto("karla");

    await puzzlePage.hintButton.click();
    await puzzlePage.hintDialog.close.click({ timeout: 15_000 });

    await expect(puzzlePage.hintButton).toBeDisabled();
    await expect(puzzlePage.hintButton).toHaveAccessibleName("Hint used");
  } finally {
    await teardown();
  }
});
