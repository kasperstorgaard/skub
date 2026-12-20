import { waitUntil } from "cloudflare:workers";

import { EDGE_TTL_SECONDS } from "@/server/edge-cache.ts";

async function store(cache: Cache, key: string, value: unknown) {
  try {
    await cache.put(
      key,
      Response.json(value, {
        headers: { "Cache-Control": `max-age=${EDGE_TTL_SECONDS}` },
      }),
    );
  } catch {
    // A failed put only costs the next request a read.
  }
}

/**
 * A shared store read through the Worker's Cache API, per colo. Query results
 * only: never HTML, never keyed on cookies. A failing cache falls back to the
 * read; the put runs after the response.
 */
export async function readThrough<T>(
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  let cache: Cache | undefined;
  try {
    cache = await caches.open("skub:reads");
    const hit = await cache.match(key);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- we wrote this JSON ourselves
    if (hit) return (await hit.json()) as T;
  } catch {
    cache = undefined;
  }

  const value = await load();
  if (cache) waitUntil(store(cache, key, value));
  return value;
}
