import names from "./danish-names.json" with { type: "json" };

/**
 * Danish name pool for naming puzzles at promote time, matching the corpus
 * convention of naming puzzles after people (erik, malene, torstein…). Imported
 * from `danish-names.json`.
 *
 * The pool is the union of Danmarks Statistik's "Navne til nyfødte" top-50
 * lists for every year from 1985 to 2025, ordered most-given first. Small on
 * purpose: popularity is the only thing keeping the names recognisable, and
 * the longer tail of any Danish name list is names essentially nobody is
 * called. Nothing reads the ordering — picks are uniform — but it makes the
 * file self-describing.
 */

/** The Danish name pool. */
export function getDanishNames(): string[] {
  return names;
}

/**
 * Picks a random pool name not present in `used` (case-insensitive). When the
 * pool is exhausted, falls back to suffixing a random base name with the lowest
 * free ordinal (`Hans-2`, `Hans-3`, …), so it never runs out of names.
 */
export function pickUnusedName(used: Set<string>): string {
  const usedLower = new Set([...used].map((name) => name.toLowerCase()));
  const pool = getDanishNames();

  const available = pool.filter((name) => !usedLower.has(name.toLowerCase()));
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }

  const base = pool[Math.floor(Math.random() * pool.length)];
  for (let ordinal = 2; ; ordinal++) {
    const suffixed = `${base}-${ordinal}`;
    if (!usedLower.has(suffixed.toLowerCase())) return suffixed;
  }
}
