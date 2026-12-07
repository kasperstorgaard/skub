// oxlint-disable skub/use-hash-alias -- e2e/ is outside the #/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getPuzzleSolution,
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
