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
  // The spend landed: the hint is used (the preview isn't dev, so the limit applies)
  await expect(puzzle.hintButton).toHaveAccessibleName("Hint used");
  await expect(puzzle.hintButton).toBeDisabled();
});

// The server solves it: the Worker needs JS.
test("a player without JS who asks for a hint sees the move to make @nojs-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2ehnj") });
  await addUserCookie(context, user.id);
  const [firstMove] = await getPuzzleSolution("karla");
  const puzzle = new PuzzlePage(page);
  await puzzle.goto("karla");

  await puzzle.hintButton.click();

  await expect(puzzle.hintedMove(firstMove)).toBeVisible();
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
