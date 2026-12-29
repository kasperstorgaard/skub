import { getMovesLeft, getStartLength } from "@/game/levels.ts";
import type { Level } from "@/game/levels.ts";
import type { Score } from "@/game/score.ts";
import type { Puzzle } from "@/game/types.ts";

const STAR_NAMES = ["solve", "perfect", "perfect"];

/** The `puzzle_solved` properties: moves and minimum are the played level's. */
export function getPuzzleSolvedProperties(
  puzzle: Pick<Puzzle, "slug" | "minMoves">,
  solve: { moves: unknown[]; level: Level; score: Score },
) {
  return {
    puzzle_slug: puzzle.slug,
    puzzle_min_moves: getMovesLeft(puzzle.minMoves, solve.level),
    game_moves:
      solve.moves.length - getStartLength(puzzle.minMoves, solve.level),
    level: solve.level,
    stars: [
      ...STAR_NAMES.slice(0, solve.score.stars),
      ...(solve.score.pioneer ? ["first"] : []),
    ],
  };
}

/** The `hint_requested` properties: `moves` are those played when the hint was asked, at the level played. */
export function getHintRequestedProperties(
  puzzle: Pick<Puzzle, "slug" | "minMoves">,
  hint: { moves: unknown[]; level: Level },
) {
  return {
    puzzle_slug: puzzle.slug,
    puzzle_min_moves: getMovesLeft(puzzle.minMoves, hint.level),
    game_moves: hint.moves.length - getStartLength(puzzle.minMoves, hint.level),
    level: hint.level,
  };
}

/** The `tutorial_completed` properties: a solve's moves, or none for "I'm ready". */
export function getTutorialCompletedProperties(
  puzzle: Pick<Puzzle, "slug" | "minMoves">,
  solve: { moves: unknown[]; level: Level } | null,
) {
  return {
    puzzle_slug: puzzle.slug,
    game_moves: solve
      ? solve.moves.length - getStartLength(puzzle.minMoves, solve.level)
      : 0,
  };
}
