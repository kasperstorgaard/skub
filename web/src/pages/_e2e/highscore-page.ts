import type { Page } from "@playwright/test";

export class HighscorePage {
  constructor(private readonly page: Page) {}

  goto(params: { period?: "all"; level?: string } = {}) {
    return this.page.goto(`/highscore?${new URLSearchParams(params)}`);
  }

  levelLink(label: "Easy" | "Medium" | "Hard") {
    return this.page
      .getByRole("navigation", { name: "Level" })
      .getByRole("link", { name: label });
  }

  playerByName(name: string) {
    return this.page.getByRole("listitem").filter({ hasText: name });
  }
}
