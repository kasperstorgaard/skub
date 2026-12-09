// oxlint-disable skub/use-hash-alias -- e2e/ is outside the #/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { PuzzlePage } from "./puzzle-page.ts";

test("a returning player solves a puzzle through portals @nojs-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eulla") });
  await addUserCookie(context, user.id);
  const moves = await getPuzzleSolution("ulla");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("ulla");

  await puzzle.solveByClicking(moves);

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

  // Not the solutions page: the board stays in the URL, so a reload is the same page.
  await expect(page).toHaveURL(/\/puzzles\/brian\?moves=/);
});

test("a duplicate solve lands on the solved board @nojs-only", async ({
  page,
}) => {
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
