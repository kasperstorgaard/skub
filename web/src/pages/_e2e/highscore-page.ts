import type { Page } from "@playwright/test";

export class HighscorePage {
  constructor(private readonly page: Page) {}

  goto(params: { period?: "all"; level?: string } = {}) {
    return this.page.goto(`/highscore?${new URLSearchParams(params)}`);
  }

  playerByName(name: string) {
    return this.page.getByRole("listitem").filter({ hasText: name });
  }
}
