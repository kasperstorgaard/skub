/** The cache holding a build's files. */
export function getCacheName(build: string) {
  return `skub-${build}`;
}

/**
 * The caches to drop: all but `kept` and those open tabs use, and
 * none while a tab's is unknown, as any could be its own.
 */
export function getUnusedCaches(
  names: readonly string[],
  kept: readonly string[],
  tabCaches: readonly (string | undefined)[],
) {
  if (tabCaches.includes(undefined)) return [];
  const used = new Set([...kept, ...tabCaches]);
  return names.filter((name) => !used.has(name));
}
