import type { ProfilePatch } from "@/db/player-store.ts";
import { normalizeBoard } from "@/game/board.ts";
import type { FeedbackSource, Rating } from "@/game/feedback.ts";
import { formatPuzzle } from "@/game/formatter.ts";
import { getLevel, type Level } from "@/game/levels.ts";
import {
  getImportedScore,
  mergeScores,
  type Score,
  type StarKind,
} from "@/game/score.ts";
import type { Move, Puzzle } from "@/game/types.ts";

/** One parsed line of the old app's backup; dates are `{ $date: iso }`. */
export type BackupLine = { key: unknown[]; value: unknown };

export type KnownPuzzle = Pick<Puzzle, "slug" | "minMoves">;

export type ImportedSolve = {
  id: string;
  slug: string;
  playerId: string | null;
  name: string;
  moves: Move[];
  flash: boolean;
  isFirst: boolean;
  /** Epoch ms. */
  at: number;
  /** Null for Flash solves. */
  level: Level | null;
};

/** An unset field is one the old app has nothing for. */
export type ImportedPlayer = { id: string; name?: string } & Pick<
  ProfilePatch,
  "theme" | "email" | "draft"
> & { tutorialDone?: true };

export type ImportedLogin = { sub: string; playerId: string };

export type ImportedSession = { id: string; sub: string; playerId: string };

export type ImportedFeedback = Rating & {
  id: string;
  playerId: string;
  /** Unset for feedback on the game. */
  slug?: string;
  message?: string;
  source: FeedbackSource;
  /** Epoch ms. */
  at: number;
};

/** The feedback that marks its puzzle rated on the player. */
export function listRatings(feedback: ImportedFeedback[]) {
  return feedback.flatMap(({ id, playerId, slug, difficulty, liked }) =>
    slug && (difficulty !== undefined || liked !== undefined)
      ? [{ id, playerId, slug }]
      : [],
  );
}

/** The old app's own stars for a player on a puzzle. */
export type ImportedScore = {
  playerId: string;
  slug: string;
  score: Score;
};

export type Backup = {
  /** To compare with, never imported. */
  scores: ImportedScore[];
  solves: ImportedSolve[];
  players: ImportedPlayer[];
  logins: ImportedLogin[];
  sessions: ImportedSession[];
  feedback: ImportedFeedback[];
  /** Solves left out, counted per slug the new app doesn't know. */
  unknownPuzzles: Record<string, number>;
};

type StoredSolution = {
  id: string;
  puzzleSlug: string;
  name: string;
  moves: Move[];
  userId?: string;
  first?: true;
  flash?: true;
};

type StoredUser = {
  name?: string;
  theme?: string;
  email?: string;
  skillLevel?: string | null;
  onboarding?: "new" | "started" | "done";
};

type StoredDraft = Omit<Puzzle, "createdAt"> & { createdAt: { $date: string } };

type StoredFeedback = Rating & {
  id: string;
  userId: string;
  puzzleSlug?: string;
  message?: string;
  source: FeedbackSource;
  createdAt: { $date: string };
};

const ULID_DIGITS = "0123456789abcdefghjkmnpqrstvwxyz";

/** Sorts the backup's lines into the records the new app stores. */
export function readBackup(
  lines: BackupLine[],
  puzzles: KnownPuzzle[],
): Backup {
  const { solves, unknownPuzzles } = readSolves(lines, puzzles);
  return {
    solves,
    unknownPuzzles,
    players: readPlayers(lines),
    logins: readLogins(lines),
    sessions: readSessions(lines),
    feedback: readFeedback(lines),
    scores: readScores(lines, solves, puzzles),
  };
}

/** The lines under a prefix, with a key of that length. */
function select(
  lines: BackupLine[],
  prefix: string,
  length: number,
): BackupLine[] {
  return lines.filter(({ key }) => key[0] === prefix && key.length === length);
}

function readSolves(
  lines: BackupLine[],
  puzzles: KnownPuzzle[],
): Pick<Backup, "solves" | "unknownPuzzles"> {
  const minMoves = new Map(puzzles.map((item) => [item.slug, item.minMoves]));
  const solves: ImportedSolve[] = [];
  const unknownPuzzles: Record<string, number> = {};

  // The other solution prefixes are copies of this one.
  for (const line of select(lines, "solutions_by_puzzle", 3)) {
    const solution = line.value as StoredSolution;
    const slug = solution.puzzleSlug;
    const moves = minMoves.get(slug);
    if (moves === undefined) {
      unknownPuzzles[slug] = (unknownPuzzles[slug] ?? 0) + 1;
      continue;
    }
    solves.push(toSolve(solution, moves));
  }

  return { solves, unknownPuzzles };
}

function toSolve(solution: StoredSolution, minMoves: number): ImportedSolve {
  const { id, puzzleSlug, userId, name, moves, flash, first } = solution;
  return {
    id,
    slug: puzzleSlug,
    playerId: userId ?? null,
    name,
    moves,
    flash: flash ?? false,
    isFirst: first ?? false,
    at: getUlidTime(id),
    level: flash ? null : getLevel(minMoves),
  };
}

/** A ULID's first 10 characters are its time in ms, base32. */
function getUlidTime(id: string): number {
  return Array.from(id.slice(0, 10)).reduce(
    (time, digit) => time * 32 + ULID_DIGITS.indexOf(digit),
    0,
  );
}

/** A draft can be stored for a player with no user record. */
function readPlayers(lines: BackupLine[]): ImportedPlayer[] {
  const players = new Map<string, ImportedPlayer>();

  for (const line of select(lines, "user", 2)) {
    // Not the value's id: the oldest records may lack it
    const id = line.key[1] as string;
    players.set(id, toPlayer(id, line.value as StoredUser));
  }

  for (const { key, value } of select(lines, "user", 3)) {
    if (key[2] !== "puzzle_draft") continue;
    const id = key[1] as string;
    const player = players.get(id) ?? { id };
    players.set(id, { ...player, draft: toDraft(value as StoredDraft) });
  }

  return [...players.values()];
}

function toPlayer(id: string, user: StoredUser): ImportedPlayer {
  const { name, theme, email, skillLevel, onboarding } = user;
  const isDone = skillLevel != null || onboarding === "done";
  return {
    id,
    name,
    theme,
    email,
    ...(isDone && { tutorialDone: true }),
  };
}

/** The new app stores a draft as the editor's markdown. */
function toDraft(draft: StoredDraft): string {
  return formatPuzzle({
    ...draft,
    createdAt: new Date(draft.createdAt.$date),
    board: normalizeBoard(draft.board),
  });
}

function readLogins(lines: BackupLine[]): ImportedLogin[] {
  return select(lines, "auth", 3).map(({ key, value }) => ({
    sub: key[1] as string,
    playerId: value as string,
  }));
}

function readSessions(lines: BackupLine[]): ImportedSession[] {
  return select(lines, "auth_session", 2).map(({ key, value }) => {
    const { sub, userId } = value as { sub: string; userId: string };
    return { id: key[1] as string, sub, playerId: userId };
  });
}

/**
 * The stars the ranking should hold per player and puzzle: the old app's own
 * score merged with each solve as imported, as the ranking merges them. Flash
 * solves count only when the player has no full solve.
 */
function readScores(
  lines: BackupLine[],
  solves: ImportedSolve[],
  puzzles: KnownPuzzle[],
): ImportedScore[] {
  const known = new Set(puzzles.map((item) => item.slug));
  const scores = new Map<string, ImportedScore>();
  for (const { key, value } of select(
    lines,
    "solution_score_by_user_puzzle",
    3,
  )) {
    const [, playerId, slug] = key as string[];
    if (!known.has(slug)) continue;
    const stored = value as string[];
    // The old app's Flash kind is one solve here.
    const stars: StarKind[] = [];
    if (stored.includes("solve") || stored.includes("flash"))
      stars.push("solve");
    if (stored.includes("perfect")) stars.push("perfect");
    const score = { stars, pioneer: stored.includes("first") };
    scores.set(`${playerId}\n${slug}`, { playerId, slug, score });
  }

  for (const [key, derived] of getSolveScores(solves, puzzles)) {
    const current = scores.get(key);
    scores.set(key, {
      playerId: derived.playerId,
      slug: derived.slug,
      score: current
        ? mergeScores(current.score, derived.score)
        : derived.score,
    });
  }
  return [...scores.values()];
}

/** Each solve's imported stars per player and puzzle; Flash only when alone. */
function getSolveScores(
  solves: ImportedSolve[],
  puzzles: KnownPuzzle[],
): Map<string, ImportedScore & { isFlash: boolean }> {
  const minMoves = new Map(puzzles.map((item) => [item.slug, item.minMoves]));
  const scores = new Map<string, ImportedScore & { isFlash: boolean }>();
  for (const solve of solves) {
    const { playerId, slug, flash } = solve;
    if (playerId === null) continue;
    const score = getImportedScore(
      { minMoves: minMoves.get(slug) ?? 0 },
      { moves: solve.moves.length, isFirst: solve.isFirst, flash },
    );
    const key = `${playerId}\n${slug}`;
    const current = scores.get(key);
    if (!current || (current.isFlash && !flash)) {
      scores.set(key, { playerId, slug, score, isFlash: flash });
    } else if (current.isFlash === flash) {
      current.score = mergeScores(current.score, score);
    }
  }
  return scores;
}

function readFeedback(lines: BackupLine[]): ImportedFeedback[] {
  return select(lines, "feedback", 2).map((line) =>
    toFeedback(line.value as StoredFeedback),
  );
}

function toFeedback(stored: StoredFeedback): ImportedFeedback {
  const { userId, puzzleSlug, createdAt, ...rest } = stored;
  return {
    ...rest,
    playerId: userId,
    slug: puzzleSlug,
    at: Date.parse(createdAt.$date),
  };
}
