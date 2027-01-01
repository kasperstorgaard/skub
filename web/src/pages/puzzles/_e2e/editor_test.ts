// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  seedUser,
  uniqueName,
} from "../../../../e2e/helpers.ts";
import { DRAFT, EditorPage } from "./editor-page.ts";

test("a player who opens the editor resumes their draft @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedr") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft(DRAFT);
  await editor.goto("/puzzles/new");

  await expect(editor.heading).toContainText("Corner turn");
});

test("a player who starts over gets a blank board @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedb") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft(DRAFT);
  // No page links to the reset: posted as a form would
  await page.request.post("/puzzles/build/reset");
  await editor.goto("/puzzles/build");

  await expect(editor.heading).toContainText("Untitled");
});

test("a player who edits the board has it saved @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eeds") });
  await addUserCookie(context, user.id);
  const editor = new EditorPage(page);
  await editor.gotoHydrated("/puzzles/build");

  const saved = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" && res.url().includes("/puzzles/build"),
  );
  await editor.name.fill("Mine");
  await editor.name.blur();
  await saved;
  await page.reload();

  await expect(editor.heading).toContainText("Mine");
});

test("a draft that can be solved shows its shortest solution @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedc") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft(DRAFT);
  await editor.goto("/puzzles/build");

  // Solves a couple of seconds after load, once the debounce is through
  await expect(editor.solutionCount).toHaveText("2", { timeout: 15_000 });
});

test("a player who switches the overlay on sees the solution on the board @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedo") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft(DRAFT);
  await editor.gotoHydrated("/puzzles/build");

  // The input is visually hidden: the click lands on the badge over it
  await editor.overlay.check({ force: true });

  // Solves a couple of seconds after load, once the debounce is through
  await expect(editor.solutionStop("1")).toBeVisible({ timeout: 15_000 });
});

test("a player who plays their draft sees it as a preview @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedp") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft(DRAFT);
  await editor.goto("/puzzles/build");

  await editor.tool("Play").click();

  await expect(editor.heading).toContainText("Preview");
});

// Posts the form the puzzle page's Edit button submits: that button only
// shows on unreleased puzzles in dev, which a deploy never has.
test("a remixed puzzle keeps the board it came from @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedm") });
  await addUserCookie(context, user.id);
  const editor = new EditorPage(page);
  await page.request.post("/puzzles/karla/clone");
  await editor.goto("/puzzles/build");

  await expect(editor.piece("puck at 7,1")).toBeVisible();
});

test("a player with a solved board is asked what to send in @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eede") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft({
    ...DRAFT,
    minMoves: 2,
  });
  await editor.goto("/puzzles/build?submit=compose");

  await expect(editor.dialogHeading).toHaveText("Send in a puzzle");
});

test("a player sends in a solved board and is thanked @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedg") });
  await addUserCookie(context, user.id);
  const editor = await new EditorPage(page).seedDraft({
    ...DRAFT,
    minMoves: 2,
  });
  await editor.goto("/puzzles/build?submit=compose");

  await editor.tool("Send").click();

  await expect(editor.dialogHeading).toHaveText("Puzzle sent");
});
