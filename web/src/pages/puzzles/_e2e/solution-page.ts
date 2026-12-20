import type { Page } from "@playwright/test";

export class SolutionPage {
  constructor(private readonly page: Page) {}

  goto(slug: string, solutionId: string) {
    return this.page.goto(`/puzzles/${slug}/solutions/${solutionId}`);
  }

  // "Solution by <name>" over the puzzle's name
  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // The replayed moves over the shortest, e.g. "8/8"; found by its text, as it has no role
  moveScore(moves: number, minMoves: number) {
    return this.page
      .getByRole("main")
      .filter({ hasText: `${moves}/${minMoves}` });
  }
}
