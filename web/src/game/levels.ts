import { getLevelStart } from "@/game/level-start.ts";
import { solveSync } from "@/game/solver.ts";
import type { Move, Puzzle } from "@/game/types.ts";

export type Level = "easy" | "medium" | "hard";

// Lowest first.
export const LEVELS: Level[] = ["easy", "medium", "hard"];

const EASY_LEFT = 6;
const MEDIUM_LEFT_MAX = 8;

/** The level a board with this many moves left sits at; 6 or fewer is easy. */
export function getLevel(minMoves: number): Level {
  if (minMoves >= 9) return "hard";
  if (minMoves >= 7) return "medium";
  return "easy";
}

/**
 * The level a board plays at: the one asked for, when the puzzle has its
 * start, else the authored board's.
 */
export function getPlayedLevel(
  puzzle: Pick<Puzzle, "minMoves" | "mediumStart" | "easyStart">,
  asked: Level | null,
): Level {
  return asked && getLevelStart(puzzle, asked).length
    ? asked
    : getLevel(puzzle.minMoves);
}

/** A level from text (a cookie or form value), or null when it isn't one. */
export function parseLevel(value: string | null | undefined): Level | null {
  return LEVELS.find((level) => level === value) ?? null;
}

/** The lock after a pick: the lowest level picked so far. */
export function lowerLevel(current: Level | null, picked: Level): Level {
  return current && LEVELS.indexOf(current) < LEVELS.indexOf(picked)
    ? current
    : picked;
}

/** The levels a puzzle can be played at: the authored one and each lower one with a start. */
export function getOfferedLevels(
  puzzle: Pick<Puzzle, "minMoves" | "mediumStart" | "easyStart">,
): Level[] {
  const authored = getLevel(puzzle.minMoves);
  return getLevels(puzzle.minMoves).filter(
    (level) => level === authored || getLevelStart(puzzle, level).length,
  );
}

/** The levels the picker asks about: onboarding puzzles play as authored. */
export function getPickerLevels(
  puzzle: Pick<
    Puzzle,
    "minMoves" | "mediumStart" | "easyStart" | "onboardingLevel"
  >,
): Level[] {
  return puzzle.onboardingLevel ? [] : getOfferedLevels(puzzle);
}

const LEVEL_LINES = ["The full puzzle.", "A little shorter.", "A quick one."];

/** What a level is, by its place among the levels on offer: the top one is the full puzzle. */
export function getLevelLine(levels: Level[], level: Level): string {
  return LEVEL_LINES[levels.length - 1 - levels.indexOf(level)];
}

const FLASH_MEDIUM_LEFT = 7;

/**
 * The level Flash's board maps to: by the moves left after its start, easy or
 * medium, never hard. Fewer than 7 left, 4 included, counts as easy.
 */
export function getFlashLevel(minMoves: number, flashStart: Move[]): Level {
  return minMoves - flashStart.length >= FLASH_MEDIUM_LEFT ? "medium" : "easy";
}

/**
 * The level the Flash switch lands on: the Flash level, when the puzzle has its
 * start. A short puzzle has none: its Flash level is the authored board.
 */
export function getOfferedFlashLevel(
  puzzle: Pick<Puzzle, "minMoves" | "flashStart" | "mediumStart" | "easyStart">,
): Level | undefined {
  if (!puzzle.flashStart) return undefined;
  const level = getFlashLevel(puzzle.minMoves, puzzle.flashStart);
  return getLevelStart(puzzle, level).length ? level : undefined;
}

/** The levels a puzzle offers: its authored level and every one below it. */
export function getLevels(minMoves: number): Level[] {
  return LEVELS.slice(0, LEVELS.indexOf(getLevel(minMoves)) + 1);
}

/** How many moves of an optimal solution a level plays for you. */
export function getStartLength(minMoves: number, level: Level): number {
  if (LEVELS.indexOf(level) >= LEVELS.indexOf(getLevel(minMoves))) return 0;
  const left =
    level === "easy" ? EASY_LEFT : Math.min(MEDIUM_LEFT_MAX, minMoves - 2);
  return minMoves - left;
}

/** The moves an optimal solution still takes from a level's start. */
export function getMovesLeft(minMoves: number, level: Level): number {
  return minMoves - getStartLength(minMoves, level);
}

type Starts = { mediumStart?: Move[]; easyStart?: Move[] };

/** The starts of each lower level, cut from any optimal solution of the puzzle. */
export function getStarts(minMoves: number, solution: Move[]): Starts {
  const mediumLength = getStartLength(minMoves, "medium");
  const easyLength = getStartLength(minMoves, "easy");
  return {
    ...(mediumLength > 0 && { mediumStart: solution.slice(0, mediumLength) }),
    ...(easyLength > 0 && { easyStart: solution.slice(0, easyLength) }),
  };
}

/**
 * The starts cut from the solver's first optimal solution, or `undefined` when
 * the board is too big for the solver. Run on promotion; give crowded boards
 * their starts by hand.
 */
export function generateStarts(
  puzzle: Pick<Puzzle, "board" | "minMoves">,
): Starts | undefined {
  if (getStartLength(puzzle.minMoves, "easy") === 0) return {};

  try {
    // No need to look past the known shortest solution.
    const solution = solveSync(puzzle.board, { maxDepth: puzzle.minMoves });
    return getStarts(puzzle.minMoves, solution);
  } catch {
    return undefined;
  }
}
