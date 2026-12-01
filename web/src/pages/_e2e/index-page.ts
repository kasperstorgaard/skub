import type { Page } from "@playwright/test";

export class IndexPage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/");
  }

  get heading() {
    return this.page.getByRole("heading", { name: "Skub" });
  }

  get puzzleLink() {
    return this.page.getByRole("main").getByRole("link");
  }
}
