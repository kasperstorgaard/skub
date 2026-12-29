import { getTodaysPuzzleNumber, type SlotRange } from "@/game/date.ts";
import { parsePuzzle } from "@/game/parser.ts";
import type { Puzzle, PuzzleManifestEntry } from "@/game/types.ts";

/** The puzzle corpus: the manifest, and each puzzle's markdown by slug. */
export type PuzzleSource = {
  manifest: PuzzleManifestEntry[];
  puzzles: Record<string, string>;
};

let source: PuzzleSource | null = null;
let isDev = false;

/** Sets where the corpus comes from, and drops anything cached from another. */
export function configureLoader(
  next: PuzzleSource,
  options: { isDev: boolean },
): void {
  source = next;
  isDev = options.isDev;
  invalidateCorpus();
}

function getSource(): PuzzleSource {
  if (!source) throw new Error("Puzzle loader not configured");
  return source;
}

// simple in memory cache for this very important file
let manifestCache: PuzzleManifestEntry[] | null = null;

/**
 * The puzzle manifest, from the configured source. Cached after first read —
 * the corpus is static between requests, with one exception: promoting a
 * candidate adds a new puzzle, and that path calls {@link invalidateCorpus}.
 */
export async function getPuzzleManifest(): Promise<PuzzleManifestEntry[]> {
  if (manifestCache) return manifestCache;

  manifestCache = getSource().manifest;

  return manifestCache;
}

// Parsed puzzles by slug; callers get a copy.
const puzzleCache = new Map<string, Puzzle>();

/**
 * Drops the corpus caches, for the one thing that changes `static/puzzles`
 * while the server runs: promoting a candidate.
 */
export function invalidateCorpus(): void {
  manifestCache = null;
  puzzleCache.clear();
}

/** A manifest entry, plus whether its scheduled day is still ahead. */
export type AvailableEntry = PuzzleManifestEntry & { isFuture: boolean };

/**
 * Manifest entries available today: number <= day-of-year, onboarding
 * excluded. The schedule doesn't apply locally, so the list mixes released and
 * unreleased boards and every entry carries `isFuture`. Computed per request —
 * the manifest is only regenerated on a build, so a stored flag would go stale.
 */
export async function getAvailableEntries(): Promise<AvailableEntry[]> {
  const today = getTodaysPuzzleNumber();

  const manifest = await getPuzzleManifest();

  return manifest
    .filter((entry) => !entry.hidden)
    .filter((entry) => isDev || (entry.number ?? 0) <= today)
    .map((entry) => ({ ...entry, isFuture: (entry.number ?? 0) > today }));
}

// Parsed once and cached; never handed out uncloned.
function loadPuzzle(puzzleSlug: string): Puzzle | null {
  const cached = puzzleCache.get(puzzleSlug);
  if (cached) return cached;

  const { puzzles } = getSource();
  if (!Object.hasOwn(puzzles, puzzleSlug)) return null;

  const puzzle = parsePuzzle(puzzles[puzzleSlug]);
  puzzleCache.set(puzzleSlug, puzzle);
  return puzzle;
}

/** Loads a puzzle by slug, as a copy the caller may change. */
export async function getPuzzle(puzzleSlug: string): Promise<Puzzle | null> {
  const puzzle = loadPuzzle(puzzleSlug);
  return puzzle && structuredClone(puzzle);
}

/**
 * The puzzle of the day: the newest one whose scheduled day has come. Filters
 * the manifest directly — `getAvailableEntries` widens to the whole schedule
 * locally, and the front page is what a player sees.
 */
export async function getTodaysPuzzle() {
  const today = getTodaysPuzzleNumber();
  const manifest = await getPuzzleManifest();

  const entry = manifest
    .filter((entry) => !entry.hidden && (entry.number ?? 0) <= today)
    .toSorted((a, b) => (b.number ?? 0) - (a.number ?? 0))[0];

  return entry ? getPuzzle(entry.slug) : null;
}

/**
 * Gets the tutorial puzzle.
 */
export async function getTutorialPuzzle() {
  const manifest = await getPuzzleManifest();

  const entry = manifest.find((entry) => entry.onboardingLevel === 1);
  return entry ? getPuzzle(entry.slug) : null;
}

/**
 * The slots the archive spans: slot 1 to today, or to the last queued puzzle
 * locally, where the schedule doesn't apply.
 */
export async function getArchiveBounds(): Promise<SlotRange> {
  const entries = await getAvailableEntries();
  const last = Math.max(
    getTodaysPuzzleNumber(),
    ...entries.map((entry) => entry.number ?? 0),
  );
  return { from: 1, to: last };
}

/** One archive day: its slot and its puzzle. */
export type ArchiveDay = { number: number; puzzle: Puzzle };

/** The archive days in a run of slots, in order. */
export async function listArchiveDays(range: SlotRange): Promise<ArchiveDay[]> {
  const entries = await getAvailableEntries();
  const slugs = new Map(entries.map((entry) => [entry.number, entry.slug]));

  const days = await Promise.all(
    Array.from({ length: range.to - range.from + 1 }, async (_, i) => {
      const number = range.from + i;
      const slug = slugs.get(number);
      return { number, puzzle: slug ? await getPuzzle(slug) : null };
    }),
  );
  return days.filter((day): day is ArchiveDay => day.puzzle !== null);
}
