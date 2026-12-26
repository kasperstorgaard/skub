import { getPuzzleFileHref, PUZZLE_CACHE } from "@/lib/offline.ts";

/** Keeps a puzzle's file on the device; a saved one never changes. Rejects without a connection. */
export async function savePuzzle(slug: string) {
  const cache = await caches.open(PUZZLE_CACHE);
  const href = getPuzzleFileHref(slug);
  if (await cache.match(href)) return;

  const response = await fetch(href);
  if (response.ok && !response.redirected) await cache.put(href, response);
}
