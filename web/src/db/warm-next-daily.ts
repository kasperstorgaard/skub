import { puzzle } from "@/db/store.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { getNextDailySlug } from "@/game/next-daily.ts";
import { getPuzzleManifest } from "@/server/puzzles.ts";

/** Creates tomorrow's PuzzleDO in its region, so the first solver doesn't pay for it. Harmless to repeat. */
export async function warmNextDaily(): Promise<void> {
  const slug = getNextDailySlug(
    await getPuzzleManifest(),
    getTodaysPuzzleNumber(),
  );
  // A read on a never-written object creates it without migrating it.
  if (slug) await puzzle(slug).checkSolves([]);
}
