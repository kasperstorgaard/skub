// Browser only.
import { getPuzzleSlug, pickNextSlug, PUZZLE_CACHE } from "@/lib/offline.ts";
import { readOutbox } from "@/lib/outbox.ts";

/** The puzzle to play after `current` without a connection, if the device has one. */
export async function findNextPuzzle(current: string) {
  const list = document.querySelector<HTMLMetaElement>('meta[name="skub-day"]');
  const cache = await caches.open(PUZZLE_CACHE);
  const saved = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  const waiting = (await readOutbox()).map(({ action }) =>
    getPuzzleSlug(new URL(action, location.origin).pathname),
  );

  return pickNextSlug(list?.content.split(",") ?? [], {
    saved,
    excluded: [current, ...waiting],
  });
}
