import { getMovesLeft, getStartLength } from "@/game/levels.ts";
import type { Level } from "@/game/levels.ts";
import type { ScoreKind } from "@/game/score.ts";
import type { Puzzle } from "@/game/types.ts";

/** The `puzzle_solved` properties: moves and minimum are the played level's. */
export function getPuzzleSolvedProperties(
  puzzle: Pick<Puzzle, "slug" | "minMoves">,
  solve: { moves: unknown[]; level: Level; stars: ScoreKind[] },
) {
  return {
    puzzle_slug: puzzle.slug,
    puzzle_min_moves: getMovesLeft(puzzle.minMoves, solve.level),
    game_moves:
      solve.moves.length - getStartLength(puzzle.minMoves, solve.level),
    level: solve.level,
    stars: solve.stars,
  };
}
