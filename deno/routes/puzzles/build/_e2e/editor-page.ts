import type { Page } from "playwright";

import { BASE_URL } from "#/e2e/helpers.ts";
import { formatPuzzle } from "#/game/formatter.ts";
import type { Puzzle } from "#/game/types.ts";

/** A board no puzzle in the corpus has: the puck takes two moves to the corner. */
export const DRAFT: Puzzle = {
  number: 0,
  name: "Corner turn",
  slug: "corner-turn",
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  difficulty: "medium",
  minMoves: 0,
  board: {
    destination: { x: 7, y: 7 },
    pieces: [{ x: 0, y: 0, type: "puck" }, { x: 4, y: 4, type: "blocker" }],
    walls: [],
    holes: [],
    portals: [],
  },
};

export class EditorPage {
  constructor(private page: Page) {}

  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // The editable part of the heading: the puzzle's name
  get name() {
    return this.heading.locator("[contenteditable]");
  }

  // The shortest-solution count; its title names it while no solve is running
  get solutionCount() {
    return this.page.getByTitle("shortest possible path");
  }

  get dialogHeading() {
    return this.page.getByRole("dialog").getByRole("heading");
  }

  piece(label: string) {
    return this.page.getByRole("link", { name: label, exact: true });
  }

  tool(name: string) {
    return this.page.getByRole("button", { name, exact: true });
  }

  /** Stores a draft for the current user, as the editor's autosave would. */
  async seedDraft(puzzle: Puzzle) {
    const res = await this.page.request.post(`${BASE_URL}/api/store`, {
      data: { markdown: formatPuzzle(puzzle) },
    });
    if (!res.ok()) throw new Error(`Seed draft failed: ${res.status()}`);
    return this;
  }

  async goto(path: string) {
    await this.page.goto(`${BASE_URL}${path}`);
    return this;
  }
}
