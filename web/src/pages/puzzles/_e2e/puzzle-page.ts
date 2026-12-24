import type { Page } from "@playwright/test";

import { getSolveHref } from "@/game/actions/solve.ts";
import type { Level } from "@/game/levels.ts";
import { encodeMoves } from "@/game/strings.ts";
import type { Move } from "@/game/types.ts";

export class PuzzlePage {
  constructor(private readonly page: Page) {}

  /** The puzzle's board: a level is locked first, so the picker stays out of the way. */
  async goto(slug: string) {
    // Locked at the highest level, as picking it does, scoped to the puzzle.
    await this.page.context().addCookies([
      {
        name: "level_lock",
        value: "hard",
        url: new URL(`/puzzles/${slug}`, process.env.E2E_BASE_URL).href,
      },
    ]);
    return this.page.goto(`/puzzles/${slug}`);
  }

  /** The bare puzzle URL of a player who hasn't picked a level. */
  gotoUnpicked(slug: string) {
    return this.page.goto(`/puzzles/${slug}`);
  }

  /** The level picker's radio for a level. */
  levelRadio(name: string) {
    return this.page.getByRole("radio", { name });
  }

  /** The picker's Play button. */
  get playButton() {
    return this.page.getByRole("dialog").getByRole("button", { name: "Play" });
  }

  gotoWithMoves(slug: string, moves: string) {
    return this.page.goto(`/puzzles/${slug}?moves=${moves}`);
  }

  gotoWithPlayed(slug: string, moves: Move[]) {
    return this.gotoWithMoves(slug, encodeMoves(moves));
  }

  /** The solved board, as a recorded solve lands on it. */
  gotoSolved(slug: string, moves: Move[], level: Level | null = null) {
    return this.page.goto(getSolveHref({ slug, moves, flash: false, level }));
  }

  /** The lightbulb tool; its name flips to "Hint used" once the hint is spent. */
  get hintButton() {
    return this.page.getByRole("button", { name: /Get a hint|Hint used/ });
  }

  /** The board's highlighted target for a move. */
  hintedMove(move: Move) {
    return this.page.getByRole("link", {
      name: `move to ${move[1].x},${move[1].y}`,
      exact: true,
    });
  }

  /** The toolbar's Flash switch, while Flash is off. */
  get flashSwitch() {
    return this.page.getByRole("switch", { name: "Flash" });
  }

  /** The toolbar's Flash link, lit while Flash is on. */
  get flashOnLink() {
    return this.page.getByRole("link", { name: "Flash mode: on" });
  }

  /** The nudge to the tutorial, shown to a new player. */
  get tutorialNudge() {
    return this.page.getByRole("link", { name: /learn the basics/i });
  }

  /** The nudge to Flash, shown to a stuck player. */
  get flashNudgeLink() {
    return this.page.getByRole("link", { name: "Try Flash mode" });
  }

  /** The Flash dialog, the only dialog on a board that isn't solved. */
  get flashDialog() {
    return this.page.getByRole("dialog");
  }

  /** Any dialog's heading: the solved board's name form or celebration. */
  get dialogHeading() {
    return this.page.getByRole("dialog").getByRole("heading");
  }

  /** The first time, the switch opens the dialog; "Try it" turns Flash on. */
  async turnOnFlash() {
    await this.flashSwitch.click();
    await this.flashDialog.getByRole("button", { name: "Try it" }).click();
  }

  get heading() {
    return this.page.getByRole("heading", { level: 1 });
  }

  // Shown when the moves in the URL don't play
  get error() {
    return this.page.getByRole("alert");
  }

  // Shown after a named player solves a puzzle
  get seeSolutionsLink() {
    return this.page
      .getByRole("dialog")
      .getByRole("link", { name: /See solutions/i });
  }

  // Hidden while the celebration still offers to save the solve
  get playAgainLink() {
    return this.page
      .getByRole("dialog")
      .getByRole("link", { name: "Play again" });
  }

  // The celebration's second call to action
  get playOneMoreLink() {
    return this.page
      .getByRole("dialog")
      .getByRole("link", { name: /Play one more/i });
  }

  get nameHeading() {
    return this.page
      .getByRole("dialog")
      .getByRole("heading", { name: /Solved/i });
  }

  /** Saves the solve through the name form, the no-JS way. */
  async submitName(name: string) {
    const dialog = this.page.getByRole("dialog");
    await dialog.getByLabel("Username").fill(name);
    await dialog.getByRole("button", { name: "Save" }).click();
  }

  /** Saves the solve through the save form of a named player, the no-JS way. */
  async saveSolve() {
    const dialog = this.page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Save solve" }).click();
  }

  /** A click waits until the board can act, and for the navigation it starts. */
  async solveByClicking(moves: Move[]) {
    /* oxlint-disable no-await-in-loop -- sequential navigations */
    for (const move of moves) {
      await this.page
        .getByRole("link", { name: `at ${move[0].x},${move[0].y}` })
        .click();
      // Two guides can land on the same cell; either leaves the same board.
      await this.page
        .getByRole("link", { name: `move to ${move[1].x},${move[1].y}` })
        .first()
        .click();
    }
    /* oxlint-enable no-await-in-loop */
  }

  /** Clicks select each piece, then an arrow key slides it. */
  async solveByKeyboard(moves: Move[]) {
    /* oxlint-disable no-await-in-loop -- sequential key presses */
    for (const [from, to] of moves) {
      await this.page
        .getByRole("link", { name: `at ${from.x},${from.y}` })
        .click();

      const key =
        to.x > from.x
          ? "ArrowRight"
          : to.x < from.x
            ? "ArrowLeft"
            : to.y > from.y
              ? "ArrowDown"
              : "ArrowUp";
      await this.page.keyboard.press(key);
    }
    /* oxlint-enable no-await-in-loop */
  }

  // The solutions page's nudge, opening the rating dialog over it
  get rateItLink() {
    return this.page.getByRole("link", { name: "Rate it" });
  }

  gotoSolutions(slug: string) {
    return this.page.goto(`/puzzles/${slug}/solutions`);
  }

  get feedbackDialog() {
    const dialog = this.page.getByRole("dialog");
    return {
      // The radios are visually hidden; their labels take the click
      pickDifficulty: (label: string) =>
        dialog.getByLabel(label, { exact: true }).check(),
      send: () => dialog.getByRole("button", { name: "Send" }).click(),
    };
  }
}
