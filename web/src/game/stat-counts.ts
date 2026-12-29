import type { UserScore } from "@/game/score.ts";
import type { UserStats } from "@/game/streak.ts";

/** The player's stats in the order they are shown. */
export const STAT_KINDS = ["streak", "stars", "first"] as const;
export type StatKind = (typeof STAT_KINDS)[number];
export type StatCounts = Record<StatKind, number>;

/** Stars sum the best star of each puzzle; the first-found mark is its own count. */
export function getStatCounts(
  { currentStreak }: Pick<UserStats, "currentStreak">,
  { solve, flash, perfect, first }: UserScore,
): StatCounts {
  return { streak: currentStreak, stars: solve + flash + perfect, first };
}

/** The counts as a short string, for a cookie. */
export function encodeStatCounts(counts: StatCounts): string {
  return STAT_KINDS.map((kind) => counts[kind]).join(".");
}

/** The counts of an encoded string; undefined when it isn't one. */
export function parseStatCounts(value: string): StatCounts | undefined {
  if (!/^\d+(\.\d+){2}$/.test(value)) return;
  const [streak, stars, first] = value.split(".").map(Number);
  return { streak, stars, first };
}

/** When a count that went up plays, in ms, and what it counts from. */
export type CountUp = { from: number; delay: number; duration: number };

const FIRST_DELAY = 400;
const STEP = 200;
// Many at once, as after a login, count faster
const MAX_DURATION = 1200;
/** What growing and settling back add to a count's duration. */
const GROW = 300;

/** The counts that went up since `seen`, one after the other. */
export function getCountUps(counts: StatCounts, seen: StatCounts) {
  const ups: Partial<Record<StatKind, CountUp>> = {};
  let delay = FIRST_DELAY;
  for (const kind of STAT_KINDS) {
    const steps = counts[kind] - seen[kind];
    if (steps <= 0) continue;
    const duration = Math.min(steps * STEP, MAX_DURATION);
    ups[kind] = { from: seen[kind], delay, duration };
    delay += duration + GROW;
  }
  return ups;
}
