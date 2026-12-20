import type { Page } from "@playwright/test";

import { getTodaysPuzzleNumber } from "@/game/date.ts";

export class ArchivesPage {
  constructor(private readonly page: Page) {}

  goto() {
    return this.page.goto("/puzzles");
  }

  /** The selected day's date is the page's title. */
  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  get calendar() {
    return this.page.getByRole("region", { name: "Calendar" });
  }

  /** Days that have a puzzle, named by it and whether it is solved. */
  get puzzleDays() {
    return this.calendar.getByRole("link", { name: /, (solved|unsolved)/ });
  }

  /** The selected day's card, beside the calendar: its name leads with "#number". */
  get selectedPuzzleLink() {
    return this.calendar.getByRole("link", { name: /#\d+/ });
  }

  /** Today's card in the mobile row. */
  get todaysCard() {
    return this.page.getByRole("link", {
      name: new RegExp(`#${getTodaysPuzzleNumber()}\\b`),
    });
  }

  get previousMonthLink() {
    return this.page.getByRole("link", { name: /^Previous month/ });
  }
}
