import { puzzle } from "@/db/store.ts";
import { getWeekPuzzleNumbers } from "@/game/date.ts";
import {
  mergeWeeklyHighscore,
  type WeeklyEntry,
} from "@/game/weekly-highscore.ts";
import { getAvailableEntries } from "@/server/puzzles.ts";

/**
 * The week's ranking: the released dailies of the week `today` falls in,
 * Monday to Sunday, each read in parallel and merged. Flash solves count, as
 * on Deno.
 */
export async function getWeeklyHighscore(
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
    entries.map((entry) => puzzle(entry.slug).listBestSolves("any")),
  );
  return mergeWeeklyHighscore(days);
}
