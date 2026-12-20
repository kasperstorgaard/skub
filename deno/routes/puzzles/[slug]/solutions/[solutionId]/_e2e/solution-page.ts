import type { Page } from "playwright";

import { BASE_URL } from "#/e2e/helpers.ts";

export class SolutionPage {
  constructor(private page: Page) {}

  async goto(slug: string, solutionId: string) {
    await this.page.goto(
      `${BASE_URL}/puzzles/${slug}/solutions/${solutionId}`,
    );
    return this;
  }

  // "Solution by <name>" over the puzzle's name
  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // The replayed moves over the shortest, e.g. "8/8"
  moveScore(moves: number, minMoves: number) {
    return this.page.getByRole("main").getByText(`${moves}/${minMoves}`);
  }
}
