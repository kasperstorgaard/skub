// deno-lint-ignore-file skub-imports/use-hash-alias
import type { Page } from "playwright";

import { SolutionsPage } from "../solutions/_e2e/solutions-page.ts";
import { BASE_URL } from "#/e2e/helpers.ts";
import type { Move } from "#/game/types.ts";

const SLUG_MATCHER = /\/puzzles\/([^/]+)(\/|$)/i;

export class PuzzlePage {
  constructor(private page: Page) {}

  get currentSlug() {
    return (new URL(this.page.url()).pathname.match(SLUG_MATCHER) ?? [])[1];
  }

  get backLink() {
    // Inside <main>, so the header has no banner role to scope by
    return this.page.locator("header").getByRole("link", {
      name: /^Go to (home|puzzles)$/,
    });
  }

  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // In the controls panel, not the celebration dialog
  get seeSolutionsLink() {
    return this.page.getByRole("complementary")
      .getByRole("link", { name: /See solutions/i });
  }

  // Shown after a guest solves a puzzle
  get solutionDialog() {
    const page = this.page;
    return {
      heading: page.getByRole("heading", { name: /Solved!/i }),
      usernameInput: page.getByRole("textbox", { name: /username/i }),
      submitName: async (name: string) => {
        await page.getByRole("textbox", { name: /username/i }).fill(name);
        await page.getByRole("button", { name: /Save/i }).click();
        return new SolutionsPage(page);
      },
    };
  }

  // Shown after a signed-in player solves a puzzle
  get celebrationDialog() {
    const page = this.page;
    const dialog = page.getByRole("dialog");
    return {
      heading: dialog.getByRole("heading"),
      body: dialog.locator("p"),
      seeSolutionsLink: dialog.getByRole("link", { name: /See solutions/i }),
      clickSeeSolutions: async () => {
        await dialog.getByRole("link", { name: /See solutions/i }).click();
        return new SolutionsPage(page);
      },
    };
  }

  // The Flash tool, last in the toolbar
  get flashSwitch() {
    return this.page.getByRole("switch", { name: "Flash" });
  }

  // The first time, the switch opens a dialog that turns Flash on
  async turnOnFlash() {
    await this.flashSwitch.click();
    await this.page.getByRole("dialog")
      .getByRole("button", { name: "Try it", exact: true })
      .click();
    // The Flash route redirects back to the clean puzzle.
    await this.page.waitForURL(/\/puzzles\/[^/?]+$/);
    return this;
  }

  // The lightbulb tool; its name flips to "Hint used" once the allowance is spent
  get hintButton() {
    return this.page.getByRole("button", { name: /Get a hint|Hint used/ });
  }

  // The board's highlighted target for a move
  hintedMove(move: Move) {
    return this.page.getByRole("link", {
      name: `move to ${move[1].x},${move[1].y}`,
      exact: true,
    });
  }

  // Whichever dialog a solve opens: the celebration, or the name prompt
  get dialogHeading() {
    return this.page.getByRole("dialog").getByRole("heading");
  }

  // The solutions page's nudge, opening the rating dialog over it
  get rateItLink() {
    return this.page.getByRole("link", { name: "Rate it" });
  }

  async gotoSolutions(slug: string) {
    await this.page.goto(`${BASE_URL}/puzzles/${slug}/solutions`);
    return this;
  }

  get feedbackDialog() {
    const dialog = this.page.getByRole("dialog");
    return {
      heading: dialog.getByRole("heading"),
      // The radios are visually hidden; their labels take the click
      pickDifficulty: (label: string) =>
        dialog.getByLabel(label, { exact: true }).check({ force: true }),
      send: () => dialog.getByRole("button", { name: "Send" }).click(),
    };
  }

  get tutorialNudge() {
    return this.page.getByRole("link", { name: /learn the basics/i });
  }

  async goto(slug: string, opts?: Parameters<typeof this.page.goto>[1]) {
    await this.page.goto(`${BASE_URL}/puzzles/${slug}`, opts);
    return this;
  }

  async solveByClicking(moves: Move[]) {
    // Wait for the dom to be fully loaded, as this relies on event listeners to attach.
    await this.page.waitForLoadState("domcontentloaded");

    for (const move of moves) {
      await this.page.getByRole("link", {
        name: `at ${move[0].x},${move[0].y}`,
      }).click();
      // Two guides can land on the same cell; either leaves the same board.
      await this.page.getByRole("link", {
        name: `move to ${move[1].x},${move[1].y}`,
        exact: true,
      }).first().click();
    }
    return this;
  }

  async solveByKeyboard(moves: Move[]) {
    // Wait for the dom to be fully loaded, as this relies on event listeners to attach.
    // Use waitForLoadState (idempotent) rather than waitForEvent (fires once, already gone if page loaded before this call).
    await this.page.waitForLoadState("domcontentloaded");

    // Loop over moves, focus the piece, then use arrow keys to move
    for (const [from, to] of moves) {
      const fromLabel = `at ${from.x},${from.y}`;
      const toLabel = `move to ${to.x},${to.y}`;

      await this.page.getByRole("link", { name: fromLabel }).focus();

      // Wait for the guide to appear before pressing the arrow key
      await this.page.getByRole("link", { name: toLabel }).waitFor();

      const key = to.x > from.x
        ? "ArrowRight"
        : to.x < from.x
        ? "ArrowLeft"
        : to.y > from.y
        ? "ArrowDown"
        : "ArrowUp";

      // Move the piece in the right direction with arrow keys
      await this.page.keyboard.press(key);
    }

    return this;
  }
}
