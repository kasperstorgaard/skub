import type { Page } from "playwright";

import { BASE_URL } from "#/e2e/helpers.ts";

export class ErrorPage {
  constructor(private page: Page) {}

  /** Opens a URL no route answers; resolves to the HTTP response. */
  goto() {
    return this.page.goto(`${BASE_URL}/no-such-page`);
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
