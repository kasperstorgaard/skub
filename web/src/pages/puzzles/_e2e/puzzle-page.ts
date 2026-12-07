import type { Page } from "@playwright/test";

import type { Move } from "#/game/types.ts";

export class PuzzlePage {
  constructor(private readonly page: Page) {}

  goto(slug: string) {
    return this.page.goto(`/puzzles/${slug}`);
  }

  // Shown after a named player solves a puzzle
  get seeSolutionsLink() {
    return this.page
      .getByRole("dialog")
      .getByRole("link", { name: /See solutions/i });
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
}
