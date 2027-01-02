import { isBoardSame } from "@/game/board.ts";
import {
  type Candidate,
  type CandidateSource,
  type Feedback,
  nextCandidateNumber,
  REASON_TAG_VALUES,
  type ReasonTag,
  SOLUTION_TAG_VALUES,
  type SolutionTag,
  stripVariant,
} from "@/game/candidates.ts";
import { getCanonicalMoveKey } from "@/game/strings.ts";
import type { Board, Difficulty, Move, Puzzle } from "@/game/types.ts";

/** A rating from a form: half steps, 0.5–5. Throws on anything else. */
export function parseRating(raw: string): number {
  const rating = Number(raw);
  if (raw === "" || !(rating >= 0.5 && rating <= 5) || (rating * 2) % 1 !== 0) {
    throw new Error(`Invalid rating: ${raw}`);
  }
  return rating;
}

/** What one click or save on the feedback form sends. */
export type FeedbackInput = {
  /** A rating button's value; empty clears the rating. */
  rating: string | null;
  /** A reason button's value. */
  toggle: string | null;
  /** The note textarea; absent from a form without one, which keeps the stored note. */
  note: string | null;
};

/** A textarea's CRLF line breaks as plain newlines. */
const normalizeNote = (note: string) => note.replaceAll("\r\n", "\n");

/** Applies the input to the stored feedback, a full overwrite of rating, reasons and note. */
export function applyFeedback(
  stored: Feedback,
  { rating, toggle, note }: FeedbackInput,
): Feedback {
  // Clearing the rating drops the qualitative detail too.
  if (rating === "") return { rating: undefined, reasons: [], note: undefined };

  const reasons = stored.reasons ?? [];
  if (toggle !== null && !REASON_TAG_VALUES.includes(toggle)) {
    throw new Error(`Invalid reason: ${toggle}`);
  }
  const tag = toggle as ReasonTag | null;
  const next =
    tag === null
      ? reasons
      : reasons.includes(tag)
        ? reasons.filter((reason) => reason !== tag)
        : [...reasons, tag];

  return {
    rating: rating === null ? stored.rating : parseRating(rating),
    reasons: next,
    note: note === null ? stored.note : normalizeNote(note) || undefined,
  };
}

/** Toggles one tag on one route, merging into the stored map; an empty route or map is dropped. */
export function toggleRouteTag(
  stored: Feedback,
  moves: string,
  toggle: string,
): Feedback["solutionTags"] {
  if (!SOLUTION_TAG_VALUES.includes(toggle as SolutionTag)) {
    throw new Error(`Invalid tag: ${toggle}`);
  }
  const tag = toggle as SolutionTag;
  const current = stored.solutionTags?.[moves] ?? [];
  const tags = current.includes(tag)
    ? current.filter((value) => value !== tag)
    : [...current, tag];

  const { [moves]: _, ...rest } = stored.solutionTags ?? {};
  const merged = tags.length ? { ...rest, [moves]: tags } : rest;
  return Object.keys(merged).length ? merged : undefined;
}

/** The solution a `?solution=` names, or null when absent or not one of the routes. */
export function parseSolutionIndex(
  raw: string | null,
  count: number,
): number | null {
  if (raw === null) return null;
  const index = Number(raw);
  return Number.isInteger(index) && index >= 0 && index < count ? index : null;
}

/** a, b … z, aa, ab … for the solution at an index. */
export function solutionLetter(index: number): string {
  const letter = String.fromCharCode(97 + (index % 26));
  return index < 26
    ? letter
    : solutionLetter(Math.floor(index / 26) - 1) + letter;
}

/** One solution per set of moves in any order, as the high score groups them. */
export function deduplicateSolutions(solutions: Move[][]): Move[][] {
  const distinct = new Map<string, Move[]>();
  for (const moves of solutions) {
    const key = getCanonicalMoveKey(moves);
    if (!distinct.has(key)) distinct.set(key, moves);
  }
  return [...distinct.values()];
}

/** The versions either side of a slug in its family, base first. */
export function versionNeighbours(
  slugs: string[],
  slug: string,
): { previous: string | null; next: string | null } {
  const family = slugs
    .filter((value) => stripVariant(value) === stripVariant(slug))
    .toSorted();
  const position = family.indexOf(slug);
  return {
    previous: family[position - 1] ?? null,
    next: family[position + 1] ?? null,
  };
}

/** The next free variant of a board (`erik` → `erik-b`), or null once the letters run out. */
export function nextVariant(
  origin: { name: string; slug: string },
  slugs: string[],
): { name: string; slug: string } | null {
  const name = stripVariant(origin.name);
  const slug = stripVariant(origin.slug);

  for (const letter of "bcdefghijklmnopqrstuvwxyz") {
    if (!slugs.includes(`${slug}-${letter}`)) {
      return { name: `${name}-${letter}`, slug: `${slug}-${letter}` };
    }
  }
  return null;
}

/** The next numbered slot for a board that has no name yet. */
export function numberedCandidate(slugs: string[]): {
  name: string;
  slug: string;
} {
  const slug = `candidate-${nextCandidateNumber(slugs)}`;
  return { name: slug, slug };
}

/**
 * Which entry a draft sent to review belongs to. An unchanged board keeps its
 * own name and source; a changed one forks to the next variant of what it came
 * from, so a rated board is never overwritten.
 */
export function identify(
  draft: Pick<Puzzle, "name" | "slug" | "board">,
  known: {
    corpus: Pick<Puzzle, "name" | "slug" | "board"> | null;
    stored: Pick<Candidate, "name" | "slug" | "board"> | null;
    slugs: string[];
  },
): { name: string; slug: string; source?: CandidateSource } {
  const { corpus, stored, slugs } = known;
  if (!draft.name) return { ...numberedCandidate(slugs), source: "edited" };

  if (corpus && isBoardSame(corpus.board, draft.board)) {
    return { name: corpus.name, slug: corpus.slug, source: "corpus" };
  }

  if (stored && isBoardSame(stored.board, draft.board)) {
    // Its own source stands: the merge keeps it when none is given.
    return { name: stored.name, slug: stored.slug };
  }

  const origin = stored ?? corpus;
  const variant = origin && nextVariant(origin, slugs);
  if (variant) return { ...variant, source: "edited" };

  return { ...numberedCandidate(slugs), source: "edited" };
}

/** The analysis of a board: its optimal move count and every distinct solution. */
export type Analysis = { minMoves: number; solutions: string[] };

/** Whether a stored analysis is missing or no longer describes the board. */
export function staleAnalysis(
  stored: { board: Board; solutions?: string[] } | null,
  board: Board,
): boolean {
  return !stored?.solutions || !isBoardSame(stored.board, board);
}

/** The move counts each difficulty is seeded from. */
const DIFFICULTY_BANDS: Partial<Record<Difficulty, [number, number]>> = {
  easy: [5, 6],
  medium: [7, 9],
  hard: [10, 13],
};

/** The difficulty a move count suggests; counts past the bands clamp to the nearest end. */
function difficultyForMoves(minMoves: number): Difficulty {
  for (const [difficulty, [low, high]] of Object.entries(DIFFICULTY_BANDS)) {
    if (minMoves >= low && minMoves <= high) return difficulty as Difficulty;
  }
  return minMoves < 5 ? "easy" : "ultra";
}

/**
 * A puzzle merged onto its stored entry. The board is the puzzle's; feedback,
 * provenance, creation date and difficulty belong to the entry and survive a
 * draft that arrives with them zeroed.
 */
export function mergeCandidate(
  puzzle: Puzzle,
  stored: Candidate | null,
  options: { source?: CandidateSource; analysis?: Analysis } = {},
): Candidate {
  const kept: Partial<Candidate> = stored ?? {};
  const minMoves =
    options.analysis?.minMoves ?? kept.minMoves ?? puzzle.minMoves;

  return {
    ...puzzle,
    // Numbers are the corpus schedule; a candidate has none until promoted.
    number: puzzle.number || undefined,
    source: options.source ?? kept.source ?? "generated",
    minMoves,
    difficulty: kept.difficulty ?? difficultyForMoves(minMoves),
    createdAt: kept.createdAt ?? puzzle.createdAt,
    rating: kept.rating,
    reasons: kept.reasons,
    note: kept.note,
    solutionTags: kept.solutionTags,
    genOptions: kept.genOptions,
    generatorVersion: kept.generatorVersion,
    promotedAs: kept.promotedAs,
    solutions: options.analysis?.solutions ?? kept.solutions,
  };
}
