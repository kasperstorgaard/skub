/** The cache holding a build's files. */
export function getCacheName(build: string) {
  return `skub-${build}`;
}

/**
 * The caches to drop: all but `kept` and those of the open tabs' builds, and
 * none while a tab's build is unknown, as any could be its own.
 */
export function getUnusedCaches(
  names: readonly string[],
  kept: readonly string[],
  tabBuilds: readonly (string | undefined)[],
) {
  if (tabBuilds.includes(undefined)) return [];
  const used = new Set([...kept, ...tabBuilds.map((build) => `skub-${build}`)]);
  return names.filter((name) => !used.has(name));
}
