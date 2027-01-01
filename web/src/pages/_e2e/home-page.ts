import type { Page } from "@playwright/test";

export class HomePage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/");
  }

  get cookieBanner() {
    const page = this.page;
    return {
      heading: page.getByRole("heading", { name: "Okay if I track?" }),
      policyLink: page.getByRole("link", { name: "Cookie policy" }),
      decline: () => page.getByRole("button", { name: "No thanks" }).click(),
    };
  }

  get launchBanner() {
    const page = this.page;
    return {
      heading: page.getByRole("heading", {
        name: "New year, new version of skub!",
      }),
      dismiss: () => page.getByRole("button", { name: "Got it" }).click(),
    };
  }

  get dailyPuzzleLink() {
    return this.page.getByRole("link", { name: /daily puzzle/i });
  }

  get newHereLink() {
    return this.page.getByRole("link", { name: /new here\?/i });
  }

  get starterPuzzleLink() {
    return this.page.getByRole("link", { name: /starter puzzle/i });
  }

  get quickPuzzleLink() {
    return this.page.getByRole("link", { name: /quick puzzle/i });
  }

  get randomPuzzleLink() {
    return this.page.getByRole("link", { name: /random puzzle/i });
  }

  get shuffleLink() {
    return this.page.getByRole("link", { name: "Shuffle", exact: true });
  }

  get streak() {
    return this.page.getByRole("group", { name: "Streak" });
  }
}
