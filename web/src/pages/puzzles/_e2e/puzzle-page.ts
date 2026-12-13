import type { Page } from "@playwright/test";

import type { Move } from "@/game/types.ts";

export class PuzzlePage {
  constructor(private readonly page: Page) {}

  goto(slug: string) {
    return this.page.goto(`/puzzles/${slug}`);
  }

  gotoWithMoves(slug: string, moves: string) {
    return this.page.goto(`/puzzles/${slug}?moves=${moves}`);
  }

  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // Shown when the moves in the URL don't play
  get error() {
    return this.page.getByRole("alert");
  }

  // Shown after a named player solves a puzzle
  get seeSolutionsLink() {
    return this.page
      .getByRole("dialog")
      .getByRole("link", { name: /See solutions/i });
  }

  get nameHeading() {
    return this.page
      .getByRole("dialog")
      .getByRole("heading", { name: /Solved/i });
  }

  /** Saves the solve through the name form, the no-JS way. */
  async submitName(name: string) {
    const dialog = this.page.getByRole("dialog");
    await dialog.getByLabel("Username").fill(name);
    await dialog.getByRole("button", { name: "Save" }).click();
  }

  /** Saves the solve through the save form of a named player, the no-JS way. */
  async saveSolve() {
    const dialog = this.page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Save solve" }).click();
  }

  async solveByClicking(moves: Move[]) {
    // Each click may navigate, so each waits for the state its move produces.
    /* oxlint-disable no-await-in-loop -- sequential moves */
    // On touch screens the swipe overlay covers the board, and a click at a
    // sliding piece lands where it has left: click the link itself.
    for (const [from, to] of moves) {
      await this.page
        .getByRole("link", { name: `at ${from.x},${from.y}` })
        .dispatchEvent("click");
      // Two guides can land on the same cell; either leaves the same board.
      const guide = this.page
        .getByRole("link", { name: `move to ${to.x},${to.y}` })
        .first();
      await guide.dispatchEvent("click");
      await this.page
        .getByRole("link", { name: `at ${to.x},${to.y}` })
        .waitFor();
    }
    /* oxlint-enable no-await-in-loop */
  }

  async solveByKeyboard(moves: Move[]) {
    // Each move focuses the piece, which selects it, then slides it with an arrow key.
    /* oxlint-disable no-await-in-loop -- sequential key presses */
    for (const [from, to] of moves) {
      await this.page
        .getByRole("link", { name: `at ${from.x},${from.y}` })
        .focus();

      // Wait for the guide to appear before pressing the arrow key
      await this.page
        .getByRole("link", { name: `move to ${to.x},${to.y}` })
        .first()
        .waitFor();

      const key =
        to.x > from.x
          ? "ArrowRight"
          : to.x < from.x
            ? "ArrowLeft"
            : to.y > from.y
              ? "ArrowDown"
              : "ArrowUp";
      await this.page.keyboard.press(key);
    }
    /* oxlint-enable no-await-in-loop */
  }
}
