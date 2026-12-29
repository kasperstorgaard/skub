import { getPuzzleFileHref, PUZZLE_CACHE } from "@/lib/offline.ts";

/** Keeps a puzzle's file on the device; a saved one isn't fetched again. Rejects without a connection. */
export async function savePuzzle(slug: string) {
  const cache = await caches.open(PUZZLE_CACHE);
  const href = getPuzzleFileHref(slug);
  if (await cache.match(href)) return;

  // Without cookies: an answer that sets them could undo a solve made meanwhile
  const response = await fetch(href, { credentials: "omit" });
  if (response.ok && !response.redirected) await cache.put(href, response);
}
