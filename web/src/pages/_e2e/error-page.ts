import type { Page } from "@playwright/test";

export class ErrorPage {
  constructor(private readonly page: Page) {}

  /** Opens a URL no route answers; resolves to the HTTP response. */
  goto() {
    return this.page.goto("/no-such-page");
  }

  get heading() {
    return this.page.getByRole("heading", { name: "Page not found" });
  }

  get message() {
    return this.page.getByRole("paragraph").filter({
      hasText: "The page you were looking for doesn't exist.",
    });
  }

  get backLink() {
    return this.page.getByRole("link", { name: "Back" });
  }
}
