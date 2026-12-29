import type { Page } from "@playwright/test";

import { formatPuzzle } from "@/game/formatter.ts";
import type { Puzzle } from "@/game/types.ts";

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
    pieces: [
      { x: 0, y: 0, type: "puck" },
      { x: 4, y: 4, type: "blocker" },
    ],
    walls: [],
    holes: [],
    portals: [],
  },
};

export class EditorPage {
  constructor(private readonly page: Page) {}

  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  /** The editable part of the heading: the puzzle's name. */
  get name() {
    return this.heading.getByRole("textbox", { name: "Name" });
  }

  tool(name: string) {
    return this.page.getByRole("button", { name, exact: true });
  }

  /** The shortest-solution count; its title names it while no solve is running. */
  get solutionCount() {
    return this.page.getByRole("status", { name: "shortest possible path" });
  }

  /** The badge, clicked to switch the overlay on. */
  get overlay() {
    return this.page.getByTitle("Show the solution on the board");
  }

  /** A stop's move numbers on the board: there only while the solution shows. */
  solutionStop(moves: string) {
    return this.page.getByRole("img", { name: `Move ${moves}` });
  }

  piece(label: string) {
    return this.page.getByRole("link", { name: label, exact: true });
  }

  get dialogHeading() {
    return this.page.getByRole("dialog").getByRole("heading");
  }

  /** Stores a draft for the current player, as the editor's autosave would. */
  async seedDraft(puzzle: Puzzle) {
    const res = await this.page.request.post("/puzzles/build", {
      form: { markdown: formatPuzzle(puzzle) },
    });
    if (!res.ok()) throw new Error(`Seed draft failed: ${res.status()}`);
    return this;
  }

  /** Opens the editor once its island hydrated: edits before that have no handler, so nothing saves. */
  async gotoHydrated(path: string) {
    await this.page.goto(path);
    await this.page.waitForFunction(
      () => !document.querySelector("astro-island[ssr]"),
    );
  }

  goto(path: string) {
    return this.page.goto(path);
  }
}
