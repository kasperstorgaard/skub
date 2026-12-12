import { expect, setup } from "#/e2e/base.ts";
import { solvePuzzle } from "#/e2e/helpers.ts";
import { PuzzlePage } from "#/routes/puzzles/[slug]/_e2e/puzzle-page.ts";

// A first solve offers "Play one more"; a beginner's next is the next onboarding puzzle.
Deno.test("play next — after a beginner's first solve, Play one more opens the next onboarding puzzle", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2enna", skillLevel: "beginner" });
    const puzzlePage = await new PuzzlePage(page).goto("lars");
    await puzzlePage.solveByClicking(await solvePuzzle("lars"));

    await page.getByRole("link", { name: /Play one more/i }).click();

    await expect(page).toHaveURL(/\/puzzles\/lone$/);
  } finally {
    await teardown();
  }
});
