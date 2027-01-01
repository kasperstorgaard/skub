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
// How many moves shorter than medium's start easy's is at least.
const EASY_GAP = 2;

/** The level a board with this many moves left sits at; 6 or fewer is easy. */
export function getLevel(minMoves: number): Level {
  if (minMoves > MEDIUM_LEFT_MAX) return "hard";
  if (minMoves > EASY_LEFT_MAX) return "medium";
  return "easy";
}

/** The moves left a level asks for; no `max` for hard. */
export function getMovesBand(level: Level): { min: number; max?: number } {
  if (level === "hard") return { min: MEDIUM_LEFT_MAX + 1 };
  if (level === "medium") {
    return { min: EASY_LEFT_MAX + 1, max: MEDIUM_LEFT_MAX };
  }
  // The shortest easy start sits under the shortest medium board.
  return { min: EASY_LEFT_MAX + 1 - EASY_GAP, max: EASY_LEFT_MAX };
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

/** A board's own level, and the picked level it stands in for when the puzzle lacks that one. */
export type BoardName = { level: Level; lacks?: Level };

/** What a board is called. Onboarding boards stand in for none. */
export function getBoardName(
  puzzle: Pick<
    Puzzle,
    "minMoves" | "mediumStart" | "easyStart" | "onboardingLevel"
  >,
  asked: Level | null,
  picked?: Level,
): BoardName {
  const level = getPlayedLevel(puzzle, asked);
  const isStandIn =
    picked &&
    picked !== level &&
    !puzzle.onboardingLevel &&
    getPlayedLevel(puzzle, picked) === level;
  return isStandIn ? { level, lacks: picked } : { level };
}

/** The level the picker opens on: the one picked when it plays the board, else the board's. */
export function getPickerLevel(
  ...args: Parameters<typeof getBoardName>
): Level {
  const { level, lacks } = getBoardName(...args);
  return lacks ?? level;
}

/** Says a puzzle lacks a level, unpunctuated: the picker goes on. */
export function getNoLevelText(lacks: Level, top: Level): string {
  return `This puzzle has no ${lacks} level. ${LEVEL_NAMES[top]} is its top`;
}

/** A board's name as shown, marked with a note when it stands in for another level. */
export function getLevelMark({ level, lacks }: BoardName): {
  label: string;
  note?: string;
} {
  const label = LEVEL_NAMES[level];
  return lacks
    ? { label: `${label}*`, note: `${getNoLevelText(lacks, level)}.` }
    : { label };
}

function countMoves(count: number) {
  return count === 1 ? "1 move" : `${count} moves`;
}

/** The level and moves button's accessible name: the moves played, else the best. */
export function getMovesLabel({
  level,
  moves,
  best,
}: {
  level?: Level;
  moves: number;
  best?: number;
}): string {
  const unplayed = best ? `Your best: ${countMoves(best)}` : "Not solved yet";
  const text = moves ? countMoves(moves) : unplayed;
  return level ? `Level: ${LEVEL_NAMES[level]}. ${text}` : text;
}

/** The level a solve counts at: its own, else the authored board's. */
export function getSolveLevel(
  solve: { level: Level | null },
  authored: Level,
): Level {
  return solve.level ?? authored;
}

/** The solutions tab to show: the one asked for, else the highest the viewer has solved, else the top one. */
export function getSolutionsLevel(
  levels: Level[],
  { asked, solved }: { asked: Level | null; solved?: Level },
): Level {
  if (asked && levels.includes(asked)) return asked;
  return levels.findLast((level) => level === solved) ?? levels.at(-1)!;
}

/** The solutions tabs, lowest first: one per board on offer, named as the board is. */
export function getSolutionsTabs(
  puzzle: Parameters<typeof getBoardName>[0],
  picked?: Level,
): BoardName[] {
  return getOfferedLevels(puzzle).map((board) =>
    getBoardName(puzzle, board, picked),
  );
}

/** Whether a level is above another. */
export function isAboveLevel(level: Level, other: Level): boolean {
  return LEVELS.indexOf(level) > LEVELS.indexOf(other);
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
  // Always shorter than medium.
  const mediumLeft = getMovesLeft(minMoves, "medium");
  return minMoves - Math.min(EASY_LEFT_MAX, mediumLeft - EASY_GAP);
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
