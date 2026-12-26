// Saves the released puzzles the device lacks, slowly, while the page is open. Browser only.
import { readDeviceList } from "@/lib/device-list.ts";
import { getPuzzleFileHref, PUZZLE_CACHE } from "@/lib/offline.ts";
import { savePuzzle } from "@/lib/save-puzzle.ts";

// About 15 a minute
const PAUSE = 4000;

/** `today` are the worker's to save. */
export async function trickle(today: readonly string[]) {
  try {
    const { onboarding, unsolved, solved } = await readDeviceList();
    const cache = await caches.open(PUZZLE_CACHE);
    const saved = new Set(
      (await cache.keys()).map(({ url }) => new URL(url).pathname),
    );
    const missing = [...onboarding, ...unsolved, ...Object.keys(solved)].filter(
      (slug) => !today.includes(slug) && !saved.has(getPuzzleFileHref(slug)),
    );

    /* oxlint-disable no-await-in-loop -- one at a time, to leave the connection to the page */
    for (const slug of missing) {
      await new Promise((resolve) => setTimeout(resolve, PAUSE));
      await savePuzzle(slug);
    }
    /* oxlint-enable no-await-in-loop */
  } catch {
    // The next page goes on
  }
}
