// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addHintCookie,
  addUserCookie,
  getPuzzleSolution,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { PuzzlePage } from "./puzzle-page.ts";

// Hints are worked out in the browser, so there are none without JS.
test("a player who asks for a hint sees the move to make @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2ehal") });
  await addUserCookie(context, user.id);
  const [firstMove] = await getPuzzleSolution("karla");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("karla");

  await puzzle.hintButton.click();

  // The answer holds for a few seconds before it shows
  await expect(puzzle.hintedMove(firstMove)).toBeVisible({ timeout: 15_000 });
});

// Needs a non-dev target: dev has no hint limit, so the button stays enabled.
test("a player who has had their hint can't ask for another @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2ehoa") });
  await addUserCookie(context, user.id);
  await addHintCookie(context, "karla");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("karla");

  await expect(puzzle.hintButton).toBeDisabled();
  await expect(puzzle.hintButton).toHaveAccessibleName("Hint used");
});
