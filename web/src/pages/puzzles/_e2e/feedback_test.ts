// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { PuzzlePage } from "./puzzle-page.ts";

test("a player rates a puzzle and is thanked", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2efee") });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });
  const puzzlePage = new PuzzlePage(page);
  await puzzlePage.gotoSolutions("karla");

  await puzzlePage.rateItLink.click();
  await puzzlePage.feedbackDialog.pickDifficulty("Just right");
  await puzzlePage.feedbackDialog.send();

  await expect(puzzlePage.dialogHeading).toHaveText("Thanks!");
});
