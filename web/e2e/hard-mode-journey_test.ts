// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import { ProfilePage } from "../src/pages/_e2e/profile-page.ts";
import { PuzzlePage } from "../src/pages/puzzles/_e2e/puzzle-page.ts";
import { addUserCookie, seedUser, uniqueName } from "./helpers.ts";

// A form and a 303, so this runs with and without JS.
test("a player turns hard mode off and is asked for a level again", async ({
  page,
  context,
}) => {
  const user = await seedUser({
    name: uniqueName("e2ehard"),
    hardMode: true,
  });
  await addUserCookie(context, user.id);
  const profile = new ProfilePage(page);
  await profile.goto();

  await profile.hardModeSwitch.click();
  // Unchecked only once the server has rendered the page again
  await expect(profile.hardModeSwitch).not.toBeChecked();
  const puzzle = new PuzzlePage(page);
  await puzzle.gotoBare("laerke");

  await expect(puzzle.levelRadio("Hard")).toBeVisible();
});
