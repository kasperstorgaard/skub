import { getTodaysPuzzleNumber, type SlotRange } from "#/game/date.ts";
import { sortList } from "#/game/list.ts";
import { parsePuzzle } from "#/game/parser.ts";
import { boardCanonicalHash } from "#/game/scoring.ts";
import type {
  Difficulty,
  PaginatedData,
  PaginationState,
  Puzzle,
  PuzzleManifestEntry,
} from "#/game/types.ts";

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

// Default items per page
const ITEMS_PER_PAGE = 6;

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

let corpusHashCache: Set<string> | null = null;

// Parsed puzzles by slug; callers get a copy.
const puzzleCache = new Map<string, Puzzle>();

/**
 * Drops the corpus caches, for the one thing that changes `static/puzzles`
 * while the server runs: promoting a candidate.
 */
export function invalidateCorpus(): void {
  manifestCache = null;
  corpusHashCache = null;
  puzzleCache.clear();
}

/**
 * Canonical hashes of every puzzle board in the corpus, so /api/solve can
 * refuse a board that already ships. Reads and parses each markdown once (the
 * manifest is a
 * lightweight index without boards), then caches — the corpus is static between
 * requests.
 */
export async function getCorpusHashes(): Promise<Set<string>> {
  if (corpusHashCache) return corpusHashCache;

  const manifest = await getPuzzleManifest();
  const hashes = new Set<string>();
  for (const entry of manifest) {
    const puzzle = loadPuzzle(entry.slug);
    if (puzzle) hashes.add(boardCanonicalHash(puzzle.board));
  }

  corpusHashCache = hashes;
  return hashes;
}

/** Every puzzle slug in the corpus (from the cached manifest). */
export async function getCorpusSlugs(): Promise<Set<string>> {
  const manifest = await getPuzzleManifest();
  return new Set(manifest.map((entry) => entry.slug));
}

/**
 * Every puzzle name in the corpus (from the cached manifest), for suggesting a
 * name no puzzle holds yet.
 */
export async function getCorpusNames(): Promise<Set<string>> {
  const manifest = await getPuzzleManifest();
  return new Set(manifest.map((entry) => entry.name));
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

/**
 * Manifest entries available after today: number > day-of-year, onboarding excluded.
 */
export async function getFutureEntries() {
  const today = getTodaysPuzzleNumber();

  const manifest = await getPuzzleManifest();

  return manifest
    .filter((entry) => !entry.hidden)
    .filter((entry) => (entry.number ?? 0) > today);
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

type ListOptions = Pick<PaginationState, "page" | "itemsPerPage"> & {
  sortBy: "createdAt" | "difficulty" | "number";
  sortOrder: "ascending" | "descending";
  excludeSlugs?: string[];
  isFuture?: boolean;
};

/**
 * Lists available puzzles, paginated and sorted.
 */
export async function listPuzzles(
  options: ListOptions = {
    page: 1,
    itemsPerPage: ITEMS_PER_PAGE,
    sortBy: "createdAt",
    sortOrder: "descending",
    excludeSlugs: ["tutorial"],
  },
): Promise<PaginatedData<Puzzle>> {
  let entries = options.isFuture
    ? await getFutureEntries()
    : await getAvailableEntries();

  entries = entries.filter(
    (entry) => !options.excludeSlugs?.includes(entry.slug),
  );

  entries = sortList(entries, options);

  const totalItems = entries.length;

  const limit = options?.itemsPerPage ?? ITEMS_PER_PAGE;
  const page = options?.page ?? 1;
  const start = (page - 1) * limit;
  const end = start + limit;

  entries = entries.slice(start, end);

  const items = await Promise.all(
    entries.map((entry) => getPuzzle(entry.slug)),
  );

  if (items.some((item) => item == null)) {
    throw new Error("Manifest corrupted, unable to get all puzzles");
  }

  return {
    items: items as Puzzle[],
    pagination: {
      page,
      itemsPerPage: limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    },
  };
}

/**
 * Counts available puzzles by difficulty. Uses the cached manifest so it's cheap.
 */
export async function getDifficultyBreakdown(): Promise<
  Record<Difficulty, number>
> {
  const entries = await getAvailableEntries();

  const breakdown: Record<Difficulty, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
    ultra: 0,
  };
  for (const entry of entries) {
    breakdown[entry.difficulty]++;
  }
  return breakdown;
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
