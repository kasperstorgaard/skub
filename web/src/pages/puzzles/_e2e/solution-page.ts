import type { Page } from "@playwright/test";

export class SolutionPage {
  constructor(private readonly page: Page) {}

  goto(slug: string, solutionId: string, query = "") {
    return this.page.goto(`/puzzles/${slug}/solutions/${solutionId}${query}`);
  }

  // "Solution by <name>" over the puzzle's name
  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // The replayed moves against the shortest, e.g. "8 moves, shortest 8"
  moveScore(moves: number, minMoves: number) {
    return this.page.getByLabel(`${moves} moves, shortest ${minMoves}`);
  }

  get watchAgain() {
    return this.page.getByRole("link", { name: "Watch again" });
  }
}
