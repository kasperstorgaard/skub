import {
  getHighscore,
  type HighscoreEntry,
  type ScoreKind,
} from "@/game/score.ts";

/** A player's best solve on one day's puzzle. */
export type DaySolve = { playerId: string; name: string; stars: ScoreKind[] };

export type WeeklyEntry = HighscoreEntry & { name: string };

/**
 * A week's ranking from each day's best solves, one list per puzzle. The name
 * is the one on the player's latest day.
 */
export function mergeWeeklyHighscore(days: DaySolve[][]): WeeklyEntry[] {
  const names = new Map<string, string>();
  for (const day of days) {
    for (const solve of day) names.set(solve.playerId, solve.name);
  }

  const ranking = getHighscore(
    days.map((day) => new Map(day.map((s) => [s.playerId, s.stars]))),
  );
  return ranking.map(({ userId, userScore }) => ({
    userId,
    userScore,
    name: names.get(userId) ?? "",
  }));
}
