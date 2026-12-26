import { type Candidate, stripVariant } from "@/game/candidates.ts";
import { slugify } from "@/game/draft.ts";
import { generateFlashStart } from "@/game/flash.ts";
import { generateStarts } from "@/game/levels.ts";
import { getDanishNames } from "@/game/names.ts";
import type { Puzzle, PuzzleManifestEntry } from "@/game/types.ts";

/**
 * Slugs a candidate can't ship under: every corpus puzzle, and every other
 * family's base, where a stored board would claim the shipped puzzle's slot.
 */
export function takenSlugs(
  corpusSlugs: Iterable<string>,
  storedSlugs: string[],
  slug: string,
): Set<string> {
  const base = stripVariant(slug);
  const families = storedSlugs
    .map(stripVariant)
    .filter((other) => other !== base);
  return new Set([...corpusSlugs, ...families]);
}

/** A pool name whose slug isn't taken, to offer when a board needs a name. */
export function suggestName(
  taken: Set<string>,
  pool = getDanishNames(),
): string {
  const free = pool.filter((name) => !taken.has(slugify(name)));
  return free[Math.floor(Math.random() * free.length)];
}

/** The next free schedule slot: one past the highest number in the corpus. */
export function nextPuzzleNumber(
  entries: Pick<PuzzleManifestEntry, "number">[],
): number {
  return (
    entries.reduce((max, entry) => Math.max(max, entry.number ?? 0), 0) + 1
  );
}

export type PickedName =
  | { name: string; slug: string }
  | { error: "empty" | "taken"; name: string };

/** A typed name as a shipping name: trimmed, or the reason it can't ship. */
export function pickName(typed: string | null, taken: Set<string>): PickedName {
  const name = typed?.trim() ?? "";
  const slug = slugify(name);
  if (!slug) return { error: "empty", name };
  if (taken.has(slug)) return { error: "taken", name };
  return { name, slug };
}

/** The promote page's sub-state: closed, or the name form with what was typed and why it failed. */
export type PromoteState =
  | { open: false }
  | { open: true; name: string; error?: "empty" | "taken" };

/** The name form is asked for with `?promote=1`; a refused name comes back as `name` and `error`. */
export function getPromoteState(
  params: URLSearchParams,
  options: { needsName: boolean; suggestion: string },
): PromoteState {
  if (!options.needsName || params.get("promote") !== "1")
    return { open: false };

  const error = params.get("error");
  return {
    open: true,
    name: params.get("name") ?? options.suggestion,
    ...((error === "empty" || error === "taken") && { error }),
  };
}

/** Where a refused name goes back to: the form, with what was typed and why. */
export function promoteErrorHref(
  page: string,
  picked: { name: string; error: "empty" | "taken" },
): string {
  const params = new URLSearchParams({
    promote: "1",
    error: picked.error,
    name: picked.name,
  });
  return `${page}?${params}`;
}

/** The plain puzzle a candidate ships as: only `Puzzle` fields, plus a generated Flash start. */
export function buildPuzzle(
  candidate: Pick<Candidate, "difficulty" | "minMoves" | "board">,
  shipping: { number: number; name: string; slug: string; createdAt: Date },
): Puzzle {
  const puzzle: Puzzle = {
    ...shipping,
    difficulty: candidate.difficulty,
    minMoves: candidate.minMoves,
    board: candidate.board,
  };
  return {
    ...puzzle,
    flashStart: generateFlashStart(puzzle),
    ...generateStarts(puzzle),
  };
}

/** The Deno app's index still carries the difficulty label. */
type DenoManifestEntry = PuzzleManifestEntry & Pick<Puzzle, "difficulty">;

/** The manifest the Deno app reads: every puzzle's entry, newest number first. */
export function buildManifest(puzzles: Puzzle[]): DenoManifestEntry[] {
  return puzzles
    .map(toManifestEntry)
    .toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0));
}

/** The index entry for one puzzle. */
export function toManifestEntry(puzzle: Puzzle): DenoManifestEntry {
  return {
    number: puzzle.number,
    slug: puzzle.slug,
    name: puzzle.name,
    createdAt: puzzle.createdAt,
    difficulty: puzzle.difficulty,
    minMoves: puzzle.minMoves,
    onboardingLevel: puzzle.onboardingLevel,
    hidden: puzzle.hidden,
  };
}
