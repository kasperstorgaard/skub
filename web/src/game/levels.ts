import { getLevelStart } from "@/game/level-start.ts";
import { solveSync } from "@/game/solver.ts";
import type { Move, Puzzle } from "@/game/types.ts";

export type Level = "easy" | "medium" | "hard";

// Lowest first.
export const LEVELS: Level[] = ["easy", "medium", "hard"];

export const LEVEL_NAMES: Record<Level, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

const EASY_LEFT_MAX = 6;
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

/**
 * What a level is on a puzzle: the levels it shares a board with, else its place
 * among the levels on offer, the top one being the full puzzle.
 */
export function getLevelLine(
  puzzle: Pick<Puzzle, "minMoves" | "mediumStart" | "easyStart">,
  level: Level,
): string {
  const board = getPlayedLevel(puzzle, level);
  const same = LEVELS.filter(
    (other) => other !== level && getPlayedLevel(puzzle, other) === board,
  );
  if (same.length) return `Same board as ${same.join(" and ")} here.`;
  const offered = getOfferedLevels(puzzle);
  return LEVEL_LINES[offered.length - 1 - offered.indexOf(level)];
}

const FLASH_MEDIUM_LEFT = 7;

/**
 * The level Flash's board maps to: by the moves left after its start, easy or
 * medium, never hard. Fewer than 7 left, 4 included, counts as easy.
 */
export function getFlashLevel(minMoves: number, flashStart: Move[]): Level {
  return minMoves - flashStart.length >= FLASH_MEDIUM_LEFT ? "medium" : "easy";
}

/** The levels of solves stored without one: full ones on the authored board, Flash ones by moves left. */
export function getStoredLevels(
  puzzle: Pick<Puzzle, "minMoves" | "flashStart">,
): { full: Level; flash: Level } {
  return {
    full: getLevel(puzzle.minMoves),
    flash: getFlashLevel(puzzle.minMoves, puzzle.flashStart ?? []),
  };
}

/** The level a solve counts at: its own, else where one stored without it sits. */
export function getSolveLevel(
  solve: { level: Level | null; flash: boolean },
  stored: { full: Level; flash: Level },
): Level {
  return solve.level ?? (solve.flash ? stored.flash : stored.full);
}

/**
 * The solutions tab to show: the one asked for, else the highest the viewer has
 * solved, `flash` being where their Flash solves show, else the top one.
 */
export function getSolutionsLevel(
  levels: Level[],
  {
    asked,
    solved,
    flash,
  }: { asked: Level | null; solved?: Level; flash?: Level },
): Level {
  if (asked && levels.includes(asked)) return asked;
  return (
    levels.findLast((level) => level === solved || level === flash) ??
    levels.at(-1)!
  );
}

/** Whether a level is above another. */
export function isAboveLevel(level: Level, other: Level): boolean {
  return LEVELS.indexOf(level) > LEVELS.indexOf(other);
}

/** Where a Flash solve shows: the level its board maps to, or the next one up on offer. */
export function getOfferedFlashLevel(
  levels: Level[],
  { minMoves, flashStart }: { minMoves: number; flashStart: Move[] },
): Level {
  const mapped = getFlashLevel(minMoves, flashStart);
  // The authored level is always on offer, and never below Flash's.
  return levels.find(
    (level) => LEVELS.indexOf(level) >= LEVELS.indexOf(mapped),
  )!;
}

/** The levels a puzzle offers: its authored level and every one below it. */
export function getLevels(minMoves: number): Level[] {
  return LEVELS.slice(0, LEVELS.indexOf(getLevel(minMoves)) + 1);
}

/** How many moves of an optimal solution a level plays for you. */
export function getStartLength(minMoves: number, level: Level): number {
  if (LEVELS.indexOf(level) >= LEVELS.indexOf(getLevel(minMoves))) return 0;
  if (level === "medium") {
    return minMoves - Math.min(MEDIUM_LEFT_MAX, minMoves - 2);
  }
  // Always two moves shorter than medium.
  const mediumLeft = getMovesLeft(minMoves, "medium");
  return minMoves - Math.min(EASY_LEFT_MAX, mediumLeft - 2);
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
