import type { Page } from "@playwright/test";

export class ProfilePage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/profile");
  }

  get usernameInput() {
    return this.page.getByRole("textbox", { name: /username/i });
  }

  get saveButton() {
    return this.page.getByRole("button", { name: "Save", exact: true });
  }
}
