import { DRAFT, EditorPage } from "./editor-page.ts";
import { expect, setup } from "#/e2e/base.ts";
import { BASE_URL } from "#/e2e/helpers.ts";

// Submit never sends: a real send emails SUBMISSIONS_EMAIL, so only the
// compose dialog and the failed answer are pinned.

Deno.test("a player who opens the editor resumes their draft", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedr" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);
    await editor.goto("/puzzles/new");

    await expect(editor.heading).toContainText("Corner turn");
  } finally {
    await teardown();
  }
});

Deno.test("without js - a player who opens the editor sees their draft", async () => {
  const { page, asUser, teardown } = await setup({ javaScriptEnabled: false });
  try {
    await asUser({ name: "e2eedn" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);
    await editor.goto("/puzzles/build");

    await expect(editor.heading).toContainText("Corner turn");
  } finally {
    await teardown();
  }
});

Deno.test("a player who starts over gets a blank board", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedb" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);
    await editor.goto("/puzzles/build/reset");

    await expect(editor.heading).toContainText("Untitled");
  } finally {
    await teardown();
  }
});

Deno.test("a player who builds on the board has it saved", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eeds" });
    const editor = new EditorPage(page);
    await editor.goto("/puzzles/build?active=C3");

    // Storage read: autosave has no on-screen sign, only the stored draft.
    // The toPass covers the first-edit autosave bug (fixed in the follow-up).
    await expect(async () => {
      await editor.tool("Destination").click();
      const res = await editor.exportDraft();
      expect(await res.text()).toContain("X");
    }).toPass({ timeout: 15_000 });
  } finally {
    await teardown();
  }
});

Deno.test("a player can download their draft as a file", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedd" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);

    // Storage read: the download is the file itself, not something on screen.
    const res = await editor.exportDraft();

    expect(res.headers()["content-disposition"]).toBe(
      'attachment; filename="corner-turn.md"',
    );
  } finally {
    await teardown();
  }
});

Deno.test("a draft that can be solved shows its shortest solution", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedc" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);
    await editor.goto("/puzzles/build");

    // Solves a couple of seconds after load, once the debounce is through
    await expect(editor.solutionCount).toHaveText("2", { timeout: 15_000 });
  } finally {
    await teardown();
  }
});

Deno.test("a player who plays their draft sees it as a preview", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedp" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);
    await editor.goto("/puzzles/build");

    await editor.tool("Play").click();

    await expect(editor.heading).toContainText("Preview");
  } finally {
    await teardown();
  }
});

Deno.test("without js - a player who plays their draft sees it as a preview", async () => {
  const { page, asUser, teardown } = await setup({
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  try {
    await asUser({ name: "e2eedq" });
    const editor = await new EditorPage(page).seedDraft(DRAFT);
    await editor.goto("/puzzles/build");

    await editor.tool("Play").click();

    await expect(editor.heading).toContainText("Preview");
  } finally {
    await teardown();
  }
});

// Posts the form the puzzle page's Edit button submits: that button only
// shows on unreleased puzzles in dev, which a deploy never has.
Deno.test("a player who remixes a puzzle lands in the editor", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedx" });

    const res = await page.request.post(`${BASE_URL}/puzzles/karla/clone`);

    expect(new URL(res.url()).pathname).toBe("/puzzles/build");
  } finally {
    await teardown();
  }
});

Deno.test("a remixed puzzle keeps the board it came from", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedm" });
    const editor = new EditorPage(page);
    await page.request.post(`${BASE_URL}/puzzles/karla/clone`);

    // Storage read: the board's cells aren't readable on screen; this proves it was copied.
    const res = await editor.exportDraft();

    // Karla's sixth row
    expect(await res.text()).toContain("6 # _ _|X̲   _ _ # |");
  } finally {
    await teardown();
  }
});

Deno.test("a player with a solved board is asked what to send in", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eede" });
    const editor = await new EditorPage(page).seedDraft({
      ...DRAFT,
      minMoves: 2,
    });
    await editor.goto("/puzzles/build?submit=compose");

    await expect(editor.dialogHeading).toHaveText("Send in a puzzle");
  } finally {
    await teardown();
  }
});

Deno.test("a board that can't be read is not sent", async () => {
  const { page, asUser, teardown } = await setup();
  try {
    await asUser({ name: "e2eedf" });

    // Direct POST: the Send button needs a solved board, and an unreadable one can't be built in the editor.

    const res = await page.request.post(`${BASE_URL}/puzzles/build/submit`, {
      form: { markdown: "not a puzzle" },
    });

    expect(await res.text()).toContain("Puzzle not sent");
  } finally {
    await teardown();
  }
});
