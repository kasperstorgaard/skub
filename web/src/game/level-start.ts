import type { Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";

/** The moves a level plays for you: its start, or none at the authored board. */
export function getLevelStart(
  puzzle: Pick<Puzzle, "mediumStart" | "easyStart">,
  level: Level | null,
): Move[] {
  if (level === "medium") return puzzle.mediumStart ?? [];
  if (level === "easy") return puzzle.easyStart ?? [];
  return [];
}
