// deno-lint-ignore-file skub-imports/use-hash-alias
import { PuzzlePage } from "../puzzles/[slug]/_e2e/puzzle-page.ts";
import { HighscorePage } from "./highscore-page.ts";
import { expect, setup } from "#/e2e/base.ts";
import { solvePuzzle } from "#/e2e/helpers.ts";
import { getTodaysPuzzleNumber } from "#/game/date.ts";
import { getAvailableEntries } from "#/game/loader.ts";

Deno.test("a player who solves a puzzle is on the all-time high score", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    const user = await asUser({ name: "e2erik" });
    const moves = await solvePuzzle("karla");
    const puzzlePage = await new PuzzlePage(page).goto("karla");
    await puzzlePage.solveByClicking(moves);
    await expect(puzzlePage.celebrationDialog.heading).toBeVisible();

    const highscorePage = await new HighscorePage(page).goto("all");
    await expect(highscorePage.playerByName(user.name)).toBeVisible();
  } finally {
    await teardown();
  }
});

Deno.test("a player with a solution this week is on the weekly high score", async () => {
  const { page, asUser, addSolution, teardown } = await setup();
  try {
    const user = await asUser({ name: "e2ewen" });
    const entries = await getAvailableEntries();
    const today = entries.find((entry) =>
      entry.number === getTodaysPuzzleNumber()
    );
    const moves = await solvePuzzle(today!.slug);
    await addSolution({ puzzleSlug: today!.slug, moves });

    const highscorePage = await new HighscorePage(page).goto();
    await expect(highscorePage.playerByName(user.name)).toBeVisible();
  } finally {
    await teardown();
  }
});
