import { getLevel, getStartLength, LEVELS, type Level } from "@/game/levels.ts";
import {
  decodeScoreKinds,
  encodeScoreKinds,
  type ScoreKind,
  type ScoreProgress,
  withEarned,
} from "@/game/score.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";

/**
 * A player's best move count per solved puzzle, by slug: the moves played at
 * the highest level they've solved it at, after that level's start.
 */
export type Progress = Record<string, number>;

/** The highest level each puzzle is solved at, by slug; Flash has none. */
export type Levels = Record<string, Level>;

/** What the progress cookie carries. */
export type PlayerProgress = {
  progress: Progress;
  /** The stars at the highest level; a Flash star stands alone, with no level. */
  score: ScoreProgress;
  levels: Levels;
  rated: string[];
};

/** What the store holds, before the manifest says what a null level means. */
export type StoredProgress = {
  /** The fewest moves stored per level, the level's start included. */
  best: { slug: string; level: Level | null; moves: number }[];
  /** The best solution's kinds per level, never Flash. */
  stars: { slug: string; level: Level | null; kinds: ScoreKind[] }[];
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

// Move counts are stored in one byte, 0 meaning unsolved.
const MAX_MOVES = 255;
// The score byte: the score kinds' bits, then the level (0 none, else its
// place in {@link LEVELS}), clear of the rated bit.
const KINDS_MASK = 0x0f;
const LEVEL_SHIFT = 4;
const LEVEL_MASK = 0x03;
const RATED_BIT = 0x80;

function rank(level: Level | undefined): number {
  return level ? LEVELS.indexOf(level) : -1;
}

/**
 * The cookie after a solve. A higher level replaces the puzzle's result; the
 * same level keeps the fewer moves and the better solution's stars; a lower
 * one changes nothing. A Flash solve has no level: it leaves a Flash star, until a full
 * solve takes its place.
 */
export function withSolveResult(
  current: PlayerProgress,
  solve: {
    slug: string;
    level: Level;
    /** Moves played after the level's start. */
    moves: number;
    flash: boolean;
    /** The stars at the level, as the store counted them. */
    stars: ScoreKind[];
  },
): PlayerProgress {
  const { slug, level, moves, flash, stars } = solve;
  if (flash) {
    if (slug in current.levels) return current;
    return { ...current, score: { ...current.score, [slug]: ["flash"] } };
  }

  const diff = rank(level) - rank(current.levels[slug]);
  if (diff < 0) return current;
  const best = current.progress[slug];
  const same = diff === 0;
  return {
    ...current,
    progress: {
      ...current.progress,
      [slug]: same ? Math.min(best, moves) : moves,
    },
    levels: { ...current.levels, [slug]: level },
    score: {
      ...current.score,
      [slug]: same ? withEarned(current.score[slug] ?? [], stars) : stars,
    },
  };
}

/**
 * Best moves and highest level per puzzle from a list of solutions, `moves`
 * being the ones played after the level's start. Flash has neither.
 */
export function getProgress(
  solutions: {
    puzzleSlug: string;
    level: Level;
    moves: unknown[];
    flash?: boolean;
  }[],
): Pick<PlayerProgress, "progress" | "levels"> {
  let result: PlayerProgress = {
    progress: {},
    score: {},
    levels: {},
    rated: [],
  };
  for (const { puzzleSlug, level, moves, flash = false } of solutions) {
    if (flash) continue;
    result = withSolveResult(result, {
      slug: puzzleSlug,
      level,
      moves: moves.length,
      flash,
      stars: ["solve"],
    });
  }
  return { progress: result.progress, levels: result.levels };
}

/** The cookie with what the store holds added; nothing in it is lost. */
export function mergeProgress(
  current: PlayerProgress,
  stored: PlayerProgress,
): PlayerProgress {
  let result: PlayerProgress = {
    ...current,
    // Brings over the Flash stars, which have no level to go by.
    score: { ...stored.score, ...current.score },
    rated: [...new Set([...current.rated, ...stored.rated])],
  };
  for (const [slug, level] of Object.entries(stored.levels)) {
    result = withSolveResult(result, {
      slug,
      level,
      moves: stored.progress[slug],
      flash: false,
      stars: stored.score[slug] ?? [],
    });
  }
  return result;
}

/** Rated puzzles with one added, or the same array when it's already there. */
export function withRated(rated: string[], slug: string): string[] {
  return rated.includes(slug) ? rated : [...rated, slug];
}

type EncodeOptions = {
  score?: ScoreProgress;
  levels?: Levels;
  rated?: string[];
};

/**
 * Packs progress into two bytes per puzzle number: best moves at the highest
 * level, 0 meaning unsolved, then the stars as bits, the level and a rated
 * bit. Puzzles with neither a number nor a reserved one are dropped.
 */
export function encodeProgress(
  progress: Progress,
  entries: Entry[],
  { score = {}, levels = {}, rated = [] }: EncodeOptions = {},
): Uint8Array {
  const numberBySlug = new Map(entries.map((e) => [e.slug, e.number]));
  const getSlot = (slug: string) =>
    RESERVED_NUMBERS[slug] ?? numberBySlug.get(slug);

  let length = 0;
  const slugs = [
    ...Object.keys(progress),
    ...Object.keys(score),
    ...Object.keys(levels),
    ...rated,
  ];
  for (const slug of slugs) {
    const number = getSlot(slug);
    if (number) length = Math.max(length, number + 1);
  }

  const bytes = new Uint8Array(length * 2);
  for (const [slug, moves] of Object.entries(progress)) {
    const number = getSlot(slug);
    if (number) bytes[number * 2] = Math.min(Math.max(moves, 1), MAX_MOVES);
  }
  for (const [slug, kinds] of Object.entries(score)) {
    const number = getSlot(slug);
    if (number) bytes[number * 2 + 1] = encodeScoreKinds(kinds);
  }
  for (const [slug, level] of Object.entries(levels)) {
    const number = getSlot(slug);
    if (number) {
      bytes[number * 2 + 1] |= (LEVELS.indexOf(level) + 1) << LEVEL_SHIFT;
    }
  }
  for (const slug of rated) {
    const number = getSlot(slug);
    if (number) bytes[number * 2 + 1] |= RATED_BIT;
  }

  return bytes;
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
  const progress: Progress = {};
  const score: ScoreProgress = {};
  const levels: Levels = {};
  const rated: string[] = [];

  for (let number = 0; number * 2 < bytes.length; number++) {
    const slug = slugByNumber.get(number);
    if (!slug) continue;

    const moves = bytes[number * 2];
    const bits = bytes[number * 2 + 1] ?? 0;
    const kindBits = bits & KINDS_MASK;
    const level = LEVELS[((bits >> LEVEL_SHIFT) & LEVEL_MASK) - 1];
    if (moves) progress[slug] = moves;
    if (kindBits) score[slug] = decodeScoreKinds(kindBits);
    if (level) levels[slug] = level;
    if (bits & RATED_BIT) rated.push(slug);
  }

  return { progress, score, levels, rated };
}

type AtLevel = {
  slug: string;
  level: Level;
  moves: number;
  kinds: ScoreKind[];
};

/** The store's rows joined per puzzle and level, a null level at the authored one. */
function groupByLevel(
  stored: StoredProgress,
  minMovesBySlug: Map<string, number>,
): AtLevel[] {
  const atLevel = new Map<string, AtLevel>();
  const getAt = (slug: string, level: Level | null) => {
    const at = level ?? getLevel(minMovesBySlug.get(slug)!);
    const found = atLevel.get(`${slug}/${at}`);
    if (found) return found;
    const created = { slug, level: at, moves: MAX_MOVES, kinds: [] };
    atLevel.set(`${slug}/${at}`, created);
    return created;
  };

  for (const { slug, level, moves } of stored.best) {
    const minMoves = minMovesBySlug.get(slug);
    if (minMoves === undefined) continue;
    const at = getAt(slug, level);
    const played = Math.max(moves - getStartLength(minMoves, at.level), 1);
    at.moves = Math.min(at.moves, played);
  }
  for (const { slug, level, kinds } of stored.stars) {
    if (!minMovesBySlug.has(slug)) continue;
    const at = getAt(slug, level);
    at.kinds = withEarned(at.kinds, kinds);
  }

  return [...atLevel.values()];
}

/**
 * The cookie's progress built from what the store holds: each puzzle at the
 * highest level solved, with its best moves and stars. A solve with no level,
 * from before levels, counts at the puzzle's authored level; moves are those
 * played after the level's start. Puzzles the manifest lacks are left out.
 */
export function buildProgress(
  stored: StoredProgress,
  entries: LevelEntry[],
): PlayerProgress {
  const minMovesBySlug = new Map(entries.map((e) => [e.slug, e.minMoves]));
  let result: PlayerProgress = {
    progress: {},
    score: {},
    levels: {},
    rated: stored.rated,
  };
  for (const { slug, level, moves, kinds } of groupByLevel(
    stored,
    minMovesBySlug,
  )) {
    result = withSolveResult(result, {
      slug,
      level,
      moves,
      flash: false,
      stars: kinds,
    });
  }
  for (const slug of stored.flash) {
    if (!minMovesBySlug.has(slug) || slug in result.levels) continue;
    result = { ...result, score: { ...result.score, [slug]: ["flash"] } };
  }

  return result;
}

/** A board's level against the highest level the player solved the puzzle at. */
export type LevelVsTop = "above" | "same" | "below";

/**
 * Where a board's level sits against the player's top level. A puzzle with no
 * level solved yet counts as the same: the cookie's stars say what is saved.
 */
export function getLevelVsTop(
  top: Level | undefined,
  board: Level,
): LevelVsTop {
  if (!top || top === board) return "same";
  return rank(board) > rank(top) ? "above" : "below";
}

/** Whether a puzzle is solved in either variant: a best, or any star. */
export function isSolved(
  slug: string,
  { progress, score }: { progress: Progress; score: ScoreProgress },
) {
  return slug in progress || (score[slug]?.length ?? 0) > 0;
}

/**
 * What a puzzle's board shows of the player's result on it. Flash shows the
 * full solve's stars, and no best.
 */
export function getBoardResult(
  slug: string,
  solved: Pick<PlayerProgress, "progress" | "score" | "levels">,
  {
    flash,
    level,
    puzzle,
  }: { flash: boolean; level: Level | null; puzzle: { minMoves: number } },
) {
  return {
    stars: solved.score[slug] ?? [],
    levelVsTop: flash
      ? ("same" as const)
      : getLevelVsTop(solved.levels[slug], level ?? getLevel(puzzle.minMoves)),
    hasSolved: isSolved(slug, solved),
    bestMoves: flash ? undefined : solved.progress[slug],
  };
}
