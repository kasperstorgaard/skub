import type { Page } from "@playwright/test";

import { getTutorialHref } from "@/game/tutorial.ts";
import type { Move } from "@/game/types.ts";

export class TutorialPage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/puzzles/tutorial");
  }

  /** Straight to solving: the board the "Try it" link opens. */
  gotoSolving() {
    return this.page.goto(getTutorialHref("solve"));
  }

  get welcomeHeading() {
    return this.page.getByRole("heading", { name: /welcome to skub/i });
  }

  get piecesHeading() {
    return this.page.getByRole("heading", { name: /how it works/i });
  }

  get solutionHeading() {
    return this.page.getByRole("heading", {
      name: /that's one way to solve it/i,
    });
  }

  get solvedHeading() {
    return this.page.getByRole("heading", { name: /you found a solution/i });
  }

  clickNext() {
    return this.page.getByRole("link", { name: /how it works/i }).click();
  }

  clickTryIt() {
    return this.page.getByRole("link", { name: /try it/i }).click();
  }

  clickShowMe() {
    return this.page.getByRole("link", { name: /show me/i }).click();
  }

  clickImReady() {
    return this.page.getByRole("button", { name: /i'm ready/i }).click();
  }

  /** A click waits until the board can act, and for the navigation it starts. */
  async solveByClicking(moves: Move[]) {
    /* oxlint-disable no-await-in-loop -- sequential navigations */
    for (const move of moves) {
      await this.page
        .getByRole("link", { name: `at ${move[0].x},${move[0].y}` })
        .click();
      await this.page
        .getByRole("link", { name: `move to ${move[1].x},${move[1].y}` })
        .first()
        .click();
    }
    /* oxlint-enable no-await-in-loop */
  }
}
