import type { Page } from "@playwright/test";

export class SolutionsPage {
  constructor(private readonly page: Page) {}

  goto(slug: string, query = "") {
    return this.page.goto(`/puzzles/${slug}/solutions${query}`);
  }

  levelTab(name: "Easy" | "Medium" | "Hard") {
    return this.page.getByRole("link", { name, exact: true });
  }

  get watchFirst() {
    return this.page.getByRole("link", { name: /Watch/i }).first();
  }

  // List items have no accessible name, so they are found by their text.
  // By name, or as "you" once a path has more players than it names
  ownSolve(name: string) {
    const items = this.page.getByRole("main").getByRole("listitem");
    return items
      .filter({ hasText: name })
      .or(items.filter({ hasText: /^you$/ }))
      .first();
  }
}
