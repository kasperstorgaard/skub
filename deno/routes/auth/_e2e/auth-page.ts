import type { Page } from "playwright";

import { BASE_URL } from "#/e2e/helpers.ts";

export class AuthPage {
  constructor(private page: Page) {}

  get loginLink() {
    return this.page.getByRole("link", { name: "Log in with email" });
  }

  get logoutLink() {
    return this.page.getByRole("link", { name: "Log out" });
  }

  email(email: string) {
    return this.page.getByText(email);
  }

  async goto() {
    await this.page.goto(`${BASE_URL}/profile`);
    return this;
  }

  /** Resolves once the browser is on Auth0's authorize or login page. */
  async waitForAuth0() {
    const host = new URL(BASE_URL).host;
    await this.page.waitForURL((url) =>
      url.host !== host && /^\/(authorize|u\/)/.test(url.pathname)
    );
  }
}
