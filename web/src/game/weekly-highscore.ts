import { isAboveLevel, type Level } from "@/game/levels.ts";
import {
  getHighscore,
  SCORE_POINTS,
  type HighscoreEntry,
  type ScoreKind,
} from "@/game/score.ts";

/** A player's best solve at one level on one day's puzzle. */
export type DaySolve = {
  playerId: string;
  name: string;
  level: Level;
  stars: ScoreKind[];
};

export type WeeklyEntry = HighscoreEntry & { name: string };

function getPoints(stars: ScoreKind[]): number {
  return stars.reduce((points, kind) => points + SCORE_POINTS[kind], 0);
}

/** Whether a solve counts over another: more points, or a higher level on a tie. */
function countsOver(solve: DaySolve, other: DaySolve): boolean {
  const gain = getPoints(solve.stars) - getPoints(other.stars);
  return gain > 0 || (gain === 0 && isAboveLevel(solve.level, other.level));
}

/** One solve per player: the level that counts on the puzzle. */
function getCountedSolves(day: DaySolve[]): DaySolve[] {
  const counted = new Map<string, DaySolve>();
  for (const solve of day) {
    const current = counted.get(solve.playerId);
    if (!current || countsOver(solve, current)) {
      counted.set(solve.playerId, solve);
    }
  }
  return [...counted.values()];
}

/**
 * A week's ranking from each day's best solves, one list per puzzle. A puzzle
 * counts once per player. The name is the latest the player solved under, on
 * any level.
 */
export function mergeWeeklyHighscore(days: DaySolve[][]): WeeklyEntry[] {
  const names = new Map<string, string>();
  for (const { playerId, name } of days.flat()) {
    if (name) names.set(playerId, name);
  }

  const ranking = getHighscore(
    days.map(
      (day) => new Map(getCountedSolves(day).map((s) => [s.playerId, s.stars])),
    ),
  );
  return ranking.map(({ userId, userScore }) => ({
    userId,
    userScore,
    name: names.get(userId) ?? "",
  }));
}
