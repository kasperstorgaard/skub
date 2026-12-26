// Saves the released puzzles the device lacks, slowly, while the page is open. Browser only.
import { getPuzzleFileHref, PUZZLE_CACHE } from "@/lib/offline.ts";
import { savePuzzle } from "@/lib/save-puzzle.ts";

// About 15 a minute
const PAUSE = 4000;

/** `total` is how many puzzles a full device keeps; `today` are the worker's to save. */
export async function trickle(total: number, today: readonly string[]) {
  const cache = await caches.open(PUZZLE_CACHE);
  const saved = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  if (saved.length >= total) return;

  try {
    const response = await fetch("/api/puzzles");
    if (!response.ok) return;
    const slugs: string[] = await response.json();
    const missing = slugs.filter(
      (slug) =>
        !today.includes(slug) && !saved.includes(getPuzzleFileHref(slug)),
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
