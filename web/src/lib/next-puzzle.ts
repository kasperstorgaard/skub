// Browser only.
import { readDeviceList } from "@/lib/device-list.ts";
import {
  type Device,
  getPuzzleSlug,
  pickNextSlug,
  PUZZLE_CACHE,
} from "@/lib/offline.ts";
import { readOutbox } from "@/lib/outbox.ts";

export async function readDevice(): Promise<Device> {
  const cache = await caches.open(PUZZLE_CACHE);
  const saved = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  const waiting = (await readOutbox()).map(({ action }) =>
    getPuzzleSlug(new URL(action, location.origin).pathname),
  );
  return { list: await readDeviceList(), saved, waiting };
}

/** The puzzle to play after `current` without a connection, if the device has one. */
export async function findNextPuzzle(current: string) {
  return pickNextSlug(await readDevice(), { excluded: [current] });
}
