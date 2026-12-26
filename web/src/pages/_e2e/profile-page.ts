import type { Page } from "@playwright/test";

export class ProfilePage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/profile");
  }

  get usernameInput() {
    return this.page.getByRole("textbox", { name: /username/i });
  }

  get loginLink() {
    return this.page.getByRole("link", { name: "Log in with email" });
  }

  get logoutLink() {
    return this.page.getByRole("link", { name: "Log out" });
  }

  email(email: string) {
    return this.page.getByRole("paragraph").filter({ hasText: email });
  }

  get hardModeSwitch() {
    return this.page.getByRole("switch", { name: "Hard mode" });
  }

  get statsHeading() {
    return this.page.getByRole("heading", { name: "Stats" });
  }

  get saveButton() {
    return this.page.getByRole("button", { name: "Save", exact: true });
  }
}
