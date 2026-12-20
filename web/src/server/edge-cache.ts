/** How long a shared read is served from the edge before it is read again. */
export const EDGE_TTL_SECONDS = 45;

/** The Cache API wants a URL; the host is never fetched. */
export function edgeCacheKey(...parts: string[]): string {
  return `https://edge-cache.invalid/${parts.map(encodeURIComponent).join(":")}`;
}
