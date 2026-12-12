import { expect, setup } from "#/e2e/base.ts";
import { BASE_URL, solvePuzzle } from "#/e2e/helpers.ts";

Deno.test("play next — a beginner who solved the first onboarding puzzle lands on the next one", async () => {
  const { page, asUser, addSolution, teardown } = await setup();
  try {
    await asUser({ name: "e2enna", skillLevel: "beginner" });
    await addSolution({ puzzleSlug: "lars", moves: await solvePuzzle("lars") });

    await page.goto(`${BASE_URL}/puzzles/recommended`);

    await expect(page).toHaveURL(/\/puzzles\/lone$/);
  } finally {
    await teardown();
  }
});

Deno.test("play next — a new player lands on the tutorial", async () => {
  const { page, teardown } = await setup();
  try {
    await page.goto(`${BASE_URL}/puzzles/recommended`);

    await expect(page).toHaveURL(/\/puzzles\/tutorial$/);
  } finally {
    await teardown();
  }
});
