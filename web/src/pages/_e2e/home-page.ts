import type { Page } from "@playwright/test";

export class HomePage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/");
  }

  get dailyPuzzleLink() {
    return this.page.getByRole("link", { name: /daily puzzle/i });
  }

  get starterPuzzleLink() {
    return this.page.getByRole("link", { name: /starter puzzle/i });
  }

  get quickPuzzleLink() {
    return this.page.getByRole("link", { name: /quick puzzle/i });
  }

  /** The streak is the first number the stats show. */
  get streak() {
    return this.page.getByRole("definition").first();
  }
}
