/** How long a shared read is served from the edge before it is read again. */
export const EDGE_TTL_SECONDS = 45;

/** The Cache API wants a URL; the host is never fetched. */
export function edgeCacheKey(...parts: string[]): string {
  return `https://edge-cache.invalid/${parts.map(encodeURIComponent).join(":")}`;
}

/**
 * A shared store read through the Worker's Cache API, per colo. Query results
 * only: never HTML, never keyed on cookies. A failing cache falls back to the read.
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
  if (!cache) return value;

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
  return value;
}
