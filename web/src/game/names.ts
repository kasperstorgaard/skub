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
