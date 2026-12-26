// Browser only.
import { getPuzzleSlug, pickNextSlug, PUZZLE_CACHE } from "@/lib/offline.ts";
import { readOutbox } from "@/lib/outbox.ts";

/** The saved files' paths, and the puzzles whose solve is waiting to be sent. */
export async function readDevicePuzzles() {
  const cache = await caches.open(PUZZLE_CACHE);
  const saved = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  const waiting = (await readOutbox()).map(({ action }) =>
    getPuzzleSlug(new URL(action, location.origin).pathname),
  );
  return { saved, waiting };
}

/** The puzzle to play after `current` without a connection, if the device has one. */
export async function findNextPuzzle(current: string) {
  const list = document.querySelector<HTMLMetaElement>('meta[name="skub-day"]');
  const { saved, waiting } = await readDevicePuzzles();

  return pickNextSlug(list?.content.split(",") ?? [], {
    saved,
    excluded: [current, ...waiting],
  });
}
