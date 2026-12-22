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
  await editor.goto("/puzzles/build/reset");

  await expect(editor.heading).toContainText("Untitled");
});

test("a player who edits the board has it saved @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eeds") });
  await addUserCookie(context, user.id);
  const editor = new EditorPage(page);
  await editor.goto("/puzzles/build");
  // The name is editable before hydration, but only a hydrated island saves it
  await expect(editor.hydrated).toHaveCount(1);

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
test("a player who remixes a puzzle lands in the editor @js-only", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2eedx") });
  await addUserCookie(context, user.id);

  const res = await page.request.post("/puzzles/karla/clone");

  expect(new URL(res.url()).pathname).toBe("/puzzles/build");
});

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

  // Previews email Resend's test sink (delivered@resend.dev), so nothing reaches an inbox.
  await editor.tool("Send").click();

  await expect(editor.dialogHeading).toHaveText("Puzzle sent");
});

test("a board that can't be read is not sent", async ({ page, context }) => {
  const user = await seedUser({ name: uniqueName("e2eedf") });
  await addUserCookie(context, user.id);

  // Direct POST: the Send button needs a solved board, and an unreadable one can't be built in the editor.
  const res = await page.request.post("/puzzles/build/submit", {
    form: { id: crypto.randomUUID(), markdown: "not a puzzle" },
  });

  expect(await res.text()).toContain("Puzzle not sent");
});
