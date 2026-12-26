import { puzzle } from "@/db/store.ts";
import { getWeekPuzzleNumbers } from "@/game/date.ts";
import type { Level } from "@/game/levels.ts";
import {
  mergeWeeklyHighscore,
  type WeeklyEntry,
} from "@/game/weekly-highscore.ts";
import { getAvailableEntries, levelsOf } from "@/server/puzzles.ts";

/**
 * A level's ranking for the week: the released dailies of the week `today`
 * falls in, Monday to Sunday, each read in parallel and merged.
 */
export async function getWeeklyHighscore(
  level: Level,
  today: Date | Temporal.PlainDate = new Date(),
): Promise<WeeklyEntry[]> {
  const { from, to } = getWeekPuzzleNumbers(today);
  const entries = (await getAvailableEntries())
    .filter(
      ({ isFuture, number }) =>
        !isFuture && number !== undefined && number >= from && number <= to,
    )
    // Oldest first, so the latest day's name wins in the merge.
    .toSorted((a, b) => (a.number ?? 0) - (b.number ?? 0));

  const days = await Promise.all(
    entries.map(({ slug }) =>
      puzzle(slug).listBestSolves(level, levelsOf(slug)),
    ),
  );
  return mergeWeeklyHighscore(days);
}
