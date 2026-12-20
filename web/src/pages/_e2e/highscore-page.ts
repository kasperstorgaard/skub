import type { Page } from "@playwright/test";

export class HighscorePage {
  constructor(private readonly page: Page) {}

  goto(period?: "all") {
    return this.page.goto(
      period ? `/highscore?period=${period}` : "/highscore",
    );
  }

  playerByName(name: string) {
    return this.page.getByRole("listitem").filter({ hasText: name });
  }
}
