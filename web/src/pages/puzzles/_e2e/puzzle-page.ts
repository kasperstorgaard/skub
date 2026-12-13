import type { Page } from "@playwright/test";

import { getSolveHref } from "@/game/actions/solve.ts";
import type { Move } from "@/game/types.ts";

export class PuzzlePage {
  constructor(private readonly page: Page) {}

  goto(slug: string) {
    return this.page.goto(`/puzzles/${slug}`);
  }

  gotoWithMoves(slug: string, moves: string) {
    return this.page.goto(`/puzzles/${slug}?moves=${moves}`);
  }

  /** The solved board, as a recorded solve lands on it. */
  gotoSolved(slug: string, moves: Move[]) {
    return this.page.goto(getSolveHref({ slug, moves, flash: false }));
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

  // The celebration's second call to action
  get playOneMoreLink() {
    return this.page
      .getByRole("dialog")
      .getByRole("link", { name: /Play one more/i });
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
    // Each click navigates, so the moves go one after the other.
    /* oxlint-disable no-await-in-loop -- sequential navigations */
    for (const move of moves) {
      await this.page
        .getByRole("link", { name: `at ${move[0].x},${move[0].y}` })
        .click();
      // Two guides can land on the same cell; either leaves the same board.
      await this.page
        .getByRole("link", { name: `move to ${move[1].x},${move[1].y}` })
        .first()
        .click();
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
