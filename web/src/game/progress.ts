import { getLevel, getStartLength, LEVELS, type Level } from "@/game/levels.ts";
import {
  decodeScoreKinds,
  encodeScoreKinds,
  mergeScores,
  type ScoreKind,
  type ScoreProgress,
} from "@/game/score.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";

/**
 * The moves of each solved puzzle's result, by slug: the solve with the most
 * stars at any level, played after that level's start.
 */
export type Progress = Record<string, number>;

/** The best moves at each level a puzzle is solved at, by slug. */
export type Bests = Record<string, Partial<Record<Level, number>>>;

/** What the progress cookie carries. */
export type PlayerProgress = {
  progress: Progress;
  /** The result's stars and the pioneer of any solve; a Flash star stands alone, with no moves. */
  score: ScoreProgress;
  bests: Bests;
  rated: string[];
};

/** What the store holds, before the manifest says what a null level means. */
export type StoredProgress = {
  /** The fewest moves per level and set of stars, the level's start included; never Flash. */
  solves: {
    slug: string;
    level: Level | null;
    moves: number;
    kinds: ScoreKind[];
  }[];
  flash: string[];
  rated: string[];
};

type Entry = Pick<PuzzleManifestEntry, "slug" | "number">;
type LevelEntry = Pick<PuzzleManifestEntry, "slug" | "minMoves">;

// Unnumbered puzzles get fixed numbers far past the dailies; never reuse one.
const RESERVED_NUMBERS: Record<string, number> = {
  tutorial: 10_000,
  lars: 10_001,
  lone: 10_002,
  loke: 10_003,
};

// Per puzzle number: a best for each level, the result's moves, the score byte.
const RESULT_AT = LEVELS.length;
const BITS_AT = LEVELS.length + 1;
const SLOT_BYTES = LEVELS.length + 2;
// Move counts are stored in one byte, 0 meaning unsolved.
const MAX_MOVES = 255;
// The score byte: the score kinds' bits and a rated bit.
const KINDS_MASK = 0x0f;
const RATED_BIT = 0x80;

/** The bests with a solve's moves in, where they are its level's fewest. */
function withBest(
  bests: Bests,
  { slug, level, moves }: { slug: string; level: Level; moves: number },
): Bests {
  const best = Math.min(bests[slug]?.[level] ?? moves, moves);
  return { ...bests, [slug]: { ...bests[slug], [level]: best } };
}

type Result = { moves: number; stars: ScoreKind[] };

const countStars = (kinds: ScoreKind[]) =>
  kinds.filter((kind) => kind !== "first").length;

/** More stars win, pioneer not counted among them, then fewer moves. */
function isBetter(next: Result, current: Result): boolean {
  const diff =
    countStars(next.stars) - countStars(current.stars) ||
    current.moves - next.moves;
  return diff > 0;
}

/**
 * The cookie with a full solve in the puzzle's result: the better solve's
 * moves, the best stars and the pioneer of either, as the store merges them.
 */
function withResult(
  current: PlayerProgress,
  { slug, moves, stars }: Result & { slug: string },
): PlayerProgress {
  // A Flash star has no moves: any full solve takes its place.
  const held = current.progress[slug];
  if (held === undefined) {
    return {
      ...current,
      progress: { ...current.progress, [slug]: moves },
      score: { ...current.score, [slug]: stars },
    };
  }
  const heldStars = current.score[slug] ?? [];
  const isNext = isBetter({ moves, stars }, { moves: held, stars: heldStars });
  return {
    ...current,
    progress: { ...current.progress, [slug]: isNext ? moves : held },
    score: { ...current.score, [slug]: mergeScores(heldStars, stars) },
  };
}

/**
 * The cookie after a solve, which keeps the best at its level and, where it is
 * the better one, becomes the puzzle's result.
 */
export function withSolveResult(
  current: PlayerProgress,
  solve: {
    slug: string;
    level: Level;
    /** Moves played after the level's start. */
    moves: number;
    /** This solve's stars, as the store counted them. */
    stars: ScoreKind[];
  },
): PlayerProgress {
  const { slug, level, moves, stars } = solve;
  const bests = withBest(current.bests, { slug, level, moves });
  return withResult({ ...current, bests }, { slug, moves, stars });
}

/** The cookie with what the store holds added; nothing in it is lost. */
export function mergeProgress(
  current: PlayerProgress,
  stored: PlayerProgress,
): PlayerProgress {
  let result: PlayerProgress = {
    ...current,
    // Brings over the Flash stars, which have no moves to go by.
    score: { ...stored.score, ...current.score },
    rated: [...new Set([...current.rated, ...stored.rated])],
  };
  for (const [slug, moves] of Object.entries(stored.progress)) {
    const stars = stored.score[slug] ?? [];
    result = withResult(result, { slug, moves, stars });
  }
  let { bests } = result;
  for (const [slug, atLevel] of Object.entries(stored.bests)) {
    for (const level of LEVELS) {
      const moves = atLevel[level];
      if (moves) bests = withBest(bests, { slug, level, moves });
    }
  }
  return { ...result, bests };
}

/** The highest level a puzzle is solved at; Flash has none. */
export function getTopSolvedLevel(
  bests: Partial<Record<Level, number>> = {},
): Level | undefined {
  return LEVELS.findLast((level) => bests[level] !== undefined);
}

/** Rated puzzles with one added, or the same array when it's already there. */
export function withRated(rated: string[], slug: string): string[] {
  return rated.includes(slug) ? rated : [...rated, slug];
}

type Encodable = Pick<PlayerProgress, "bests"> &
  Partial<Pick<PlayerProgress, "progress" | "score" | "rated">>;

/**
 * Packs progress into five bytes per puzzle number: the best moves at easy,
 * medium and hard, then the result's moves, 0 meaning unsolved, then the stars
 * as bits and a rated bit. Puzzles with neither a number nor a reserved one are
 * dropped.
 */
export function encodeProgress(
  { bests, progress = {}, score = {}, rated = [] }: Encodable,
  entries: Entry[],
): Uint8Array {
  const numberBySlug = new Map(entries.map((e) => [e.slug, e.number]));
  const getSlot = (slug: string) =>
    RESERVED_NUMBERS[slug] ?? numberBySlug.get(slug);

  let length = 0;
  const slugs = [
    ...Object.keys(bests),
    ...Object.keys(progress),
    ...Object.keys(score),
    ...rated,
  ];
  for (const slug of slugs) {
    const number = getSlot(slug);
    if (number) length = Math.max(length, number + 1);
  }

  const bytes = new Uint8Array(length * SLOT_BYTES);
  const addBits = (slug: string, bits: number) => {
    const number = getSlot(slug);
    if (number) bytes[number * SLOT_BYTES + BITS_AT] |= bits;
  };
  const setMoves = (slug: string, at: number, moves: number) => {
    const number = getSlot(slug);
    const clamped = Math.min(Math.max(moves, 1), MAX_MOVES);
    if (number) bytes[number * SLOT_BYTES + at] = clamped;
  };
  for (const [slug, atLevel] of Object.entries(bests)) {
    for (const [index, level] of LEVELS.entries()) {
      const moves = atLevel[level];
      if (moves !== undefined) setMoves(slug, index, moves);
    }
  }
  for (const [slug, moves] of Object.entries(progress)) {
    setMoves(slug, RESULT_AT, moves);
  }
  for (const [slug, kinds] of Object.entries(score)) {
    addBits(slug, encodeScoreKinds(kinds));
  }
  for (const slug of rated) addBits(slug, RATED_BIT);

  return bytes;
}

/** One puzzle's bytes from {@link encodeProgress}. */
function decodeSlot(slot: Uint8Array) {
  const bests: Partial<Record<Level, number>> = {};
  for (const [index, level] of LEVELS.entries()) {
    if (slot[index]) bests[level] = slot[index];
  }
  const bits = slot[BITS_AT] ?? 0;
  const kindBits = bits & KINDS_MASK;
  return {
    bests,
    kinds: kindBits ? decodeScoreKinds(kindBits) : undefined,
    moves: slot[RESULT_AT],
    isRated: (bits & RATED_BIT) !== 0,
  };
}

/** Reads bytes from {@link encodeProgress}, skipping numbers the manifest lacks. */
export function decodeProgress(
  bytes: Uint8Array,
  entries: Entry[],
): PlayerProgress {
  const slugByNumber = new Map(entries.map((e) => [e.number, e.slug]));
  for (const [slug, number] of Object.entries(RESERVED_NUMBERS)) {
    slugByNumber.set(number, slug);
  }
  const result: PlayerProgress = {
    progress: {},
    score: {},
    bests: {},
    rated: [],
  };

  for (let number = 0; number * SLOT_BYTES < bytes.length; number++) {
    const slug = slugByNumber.get(number);
    if (!slug) continue;

    const at = number * SLOT_BYTES;
    const slot = decodeSlot(bytes.subarray(at, at + SLOT_BYTES));
    if (Object.keys(slot.bests).length) result.bests[slug] = slot.bests;
    if (slot.kinds) result.score[slug] = slot.kinds;
    if (slot.moves) result.progress[slug] = slot.moves;
    if (slot.isRated) result.rated.push(slug);
  }

  return result;
}

/**
 * The cookie's progress built from what the store holds: each puzzle's best
 * solve and its stars, and the best moves at every level. A solve with no
 * level, from before levels, counts at the puzzle's authored level; moves are
 * those played after the level's start. Puzzles the manifest lacks are left
 * out.
 */
export function buildProgress(
  stored: StoredProgress,
  entries: LevelEntry[],
): PlayerProgress {
  const minMovesBySlug = new Map(entries.map((e) => [e.slug, e.minMoves]));
  let result: PlayerProgress = {
    progress: {},
    score: {},
    bests: {},
    rated: stored.rated,
  };
  for (const { slug, level, moves, kinds } of stored.solves) {
    const minMoves = minMovesBySlug.get(slug);
    if (minMoves === undefined) continue;
    const at = level ?? getLevel(minMoves);
    result = withSolveResult(result, {
      slug,
      level: at,
      moves: Math.max(moves - getStartLength(minMoves, at), 1),
      stars: kinds,
    });
  }
  for (const slug of stored.flash) {
    if (!minMovesBySlug.has(slug) || slug in result.progress) continue;
    result = { ...result, score: { ...result.score, [slug]: ["flash"] } };
  }

  return result;
}

/** Whether a puzzle is solved in either variant: a best, or any star. */
export function isSolved(
  slug: string,
  { progress, score }: { progress: Progress; score: ScoreProgress },
) {
  return slug in progress || (score[slug]?.length ?? 0) > 0;
}

/**
 * What a puzzle's board shows of the player's result on it: whether it is
 * solved, and the best at the board's level. Flash has no level, so no best.
 */
export function getBoardResult(
  slug: string,
  solved: Pick<PlayerProgress, "progress" | "score" | "bests">,
  { level }: { level: Level | null },
) {
  return {
    hasSolved: isSolved(slug, solved),
    bestMoves: level ? solved.bests[slug]?.[level] : undefined,
  };
}
