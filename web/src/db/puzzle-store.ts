import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { fromStarFlags, toStarFlags, toStarRank } from "@/db/stars.ts";
import type { Difficulty, FeedbackSource, Rating } from "@/game/feedback.ts";
import {
  LISTED_PATHS,
  LISTED_PLAYERS,
  type PathSolution,
  type PathSummary,
} from "@/game/path-list.ts";
import { getPathGroups } from "@/game/paths.ts";
import { getSolveScore, type ScoreKind } from "@/game/score.ts";
import {
  decodeMoves,
  encodeMoves,
  getCanonicalMoveKey,
} from "@/game/strings.ts";
import type { Move, Puzzle } from "@/game/types.ts";

/** The PuzzleDO's schema; `deleteAll()` drops it, and it runs again. */
export const puzzleMigrations: readonly Migration[] = [
  [
    `CREATE TABLE solution (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      moves TEXT NOT NULL,
      move_count INTEGER NOT NULL,
      path TEXT NOT NULL,
      solve INTEGER NOT NULL,
      perfect INTEGER NOT NULL,
      first INTEGER NOT NULL,
      flash INTEGER NOT NULL,
      rank INTEGER NOT NULL,
      claimed INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    // A player finds a path once, Flash apart from full.
    "CREATE UNIQUE INDEX solution_by_player_path ON solution (player_id, path, flash)",
    // One claim per path; Flash never claims.
    "CREATE UNIQUE INDEX solution_claimed_path ON solution (path) WHERE claimed = 1",
    "CREATE INDEX solution_pending ON solution (pending) WHERE pending = 1",
    // Append-only: one row per submission, as sent.
    `CREATE TABLE feedback (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT,
      difficulty TEXT,
      liked INTEGER,
      message TEXT,
      reply_to TEXT,
      source TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    "CREATE INDEX feedback_by_player ON feedback (player_id, created_at)",
    "CREATE INDEX feedback_pending ON feedback (pending) WHERE pending = 1",
  ],
];

/** Bring a PuzzleDO's tables up to date. */
export function migratePuzzle(exec: Exec): void {
  migrate(exec, puzzleMigrations);
}

export type SolveInput = {
  /** Made by the client, so a redelivered solve is the same solve. */
  id: string;
  playerId: string;
  name: string;
  /** The whole solve: a Flash start's moves included. */
  moves: Move[];
  flash: boolean;
  /** Epoch ms. */
  at: number;
  puzzle: Pick<Puzzle, "minMoves">;
};

export type SolveResult = {
  id: string;
  /** False when the solve was already stored: nothing changed. */
  isNew: boolean;
  /** This solve claimed its path. */
  isNewPath: boolean;
  /** This solve's stars, for the celebration. */
  stars: ScoreKind[];
  /** The player's best stars on the puzzle, for the score cookie. */
  score: ScoreKind[];
};

type StoredSolution = { id: string; claimed: number } & Record<
  ScoreKind,
  number
>;

/**
 * Stores a solve, claims its path, and flags it for the outbox. Pure on
 * `exec`: the caller wraps it in `transactionSync` and arms the alarm.
 */
export function solve(exec: Exec, input: SolveInput): SolveResult {
  const { id, playerId, flash, moves, puzzle } = input;
  const path = getCanonicalMoveKey(moves);

  // Decided here, once: `first` is an event the player has already seen.
  const claimed = !flash && isPathFree(exec, path);
  const stars = getSolveScore(puzzle, {
    moves: moves.length,
    isNewPath: claimed,
    flash,
  });
  const inserted = insertSolution(exec, input, { path, claimed, stars });

  if (inserted) {
    return {
      id,
      isNew: true,
      isNewPath: claimed,
      stars,
      score: bestStars(exec, playerId),
    };
  }

  // A redelivery returns the stored result; a repeat under a new id finds no path.
  const stored = findSolution(exec, input, path);
  const isRedelivery = stored.id === id;
  return {
    id: stored.id,
    isNew: false,
    isNewPath: isRedelivery && stored.claimed === 1,
    stars: isRedelivery
      ? fromStarFlags(stored)
      : getSolveScore(puzzle, { moves: moves.length, isNewPath: false, flash }),
    score: bestStars(exec, playerId),
  };
}

/** False when the id or the player's path is already stored. */
function insertSolution(
  exec: Exec,
  input: SolveInput,
  decided: { path: string; claimed: boolean; stars: ScoreKind[] },
): boolean {
  const { path, claimed, stars } = decided;
  const { id, playerId, name, moves, at } = input;
  const flags = toStarFlags(stars);
  return (
    exec(
      `INSERT INTO solution
         (id, player_id, name, moves, move_count, path, solve, perfect, first, flash, rank, claimed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING RETURNING id`,
      id,
      playerId,
      name,
      encodeMoves(moves),
      moves.length,
      path,
      flags.solve,
      flags.perfect,
      flags.first,
      flags.flash,
      toStarRank(stars),
      claimed ? 1 : 0,
      at,
    ).toArray().length > 0
  );
}

/** No solve has claimed this path yet. */
function isPathFree(exec: Exec, path: string): boolean {
  const [row] = exec<{ free: number }>(
    "SELECT NOT EXISTS (SELECT 1 FROM solution WHERE path = ? AND claimed = 1) AS free",
    path,
  ).toArray();
  return row.free === 1;
}

function findSolution(
  exec: Exec,
  input: SolveInput,
  path: string,
): StoredSolution {
  const { id, playerId, flash } = input;
  const [stored] = exec<StoredSolution>(
    `SELECT id, claimed, solve, perfect, first, flash FROM solution
     WHERE id = ? OR (player_id = ? AND path = ? AND flash = ?)
     ORDER BY id = ? DESC LIMIT 1`,
    id,
    playerId,
    path,
    flash ? 1 : 0,
    id,
  ).toArray();
  return stored;
}

/** A player's best stars on this puzzle: their best single solution's. */
function bestStars(exec: Exec, playerId: string): ScoreKind[] {
  const [best] = exec<Record<ScoreKind, number>>(
    `SELECT solve, perfect, first, flash FROM solution
     WHERE player_id = ? ORDER BY rank DESC LIMIT 1`,
    playerId,
  ).toArray();
  return fromStarFlags(best);
}

export type FeedbackInput = Rating & {
  /** Made by the client, so a redelivered submission is the same one. */
  id: string;
  playerId: string;
  /** Unset when the player chose to stay anonymous. */
  name?: string;
  /** A message, a rating, or both. */
  message?: string;
  /** Where a reply goes, when the player gave one. */
  replyTo?: string;
  source: FeedbackSource;
  /** Epoch ms. */
  at: number;
};

export type FeedbackResult = {
  /** False when the id was already stored: nothing changed. */
  isNew: boolean;
};

/** Stores a submission and flags it for the outbox. Pure on `exec`. */
export function sendFeedback(exec: Exec, input: FeedbackInput): FeedbackResult {
  const { id, playerId, name, difficulty, liked, message, replyTo } = input;
  const inserted = exec(
    `INSERT INTO feedback
       (id, player_id, name, difficulty, liked, message, reply_to, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING RETURNING id`,
    id,
    playerId,
    name ?? null,
    difficulty ?? null,
    liked === undefined ? null : liked ? 1 : 0,
    message ?? null,
    replyTo ?? null,
    input.source,
    input.at,
  ).toArray();
  return { isNew: inserted.length > 0 };
}

/** A player's latest rating: the newest submission that rated, whole. */
export function latestRating(exec: Exec, playerId: string): Rating | undefined {
  const [row] = exec<{ difficulty: Difficulty | null; liked: number | null }>(
    `SELECT difficulty, liked FROM feedback
     WHERE player_id = ? AND (difficulty IS NOT NULL OR liked IS NOT NULL)
     ORDER BY created_at DESC, rowid DESC LIMIT 1`,
    playerId,
  ).toArray();
  if (!row) return undefined;
  return {
    ...(row.difficulty !== null && { difficulty: row.difficulty }),
    ...(row.liked !== null && { liked: row.liked === 1 }),
  };
}

/** Which solves a read counts: any, a full solve, or a Flash one. */
export type SolveVariant = "any" | "full" | "flash";

/** The SQL predicate for each variant, the one place that maps it. */
const variantPredicate: Record<SolveVariant, string> = {
  any: "1 = 1",
  full: "flash = 0",
  flash: "flash = 1",
};

export type BestSolve = {
  playerId: string;
  name: string;
  stars: ScoreKind[];
  claimed: boolean;
  rank: number;
  moveCount: number;
};

/**
 * Each player's best solve on this puzzle, in the variant: most stars, the
 * earlier on a tie. One row per player; Flash counts under "any".
 */
export function listBestSolves(exec: Exec, variant: SolveVariant): BestSolve[] {
  const rows = exec<
    {
      player_id: string;
      name: string;
      claimed: number;
      rank: number;
      move_count: number;
    } & Record<ScoreKind, number>
  >(
    `SELECT s.player_id, s.name, s.solve, s.perfect, s.first, s.flash,
            s.claimed, s.rank, s.move_count
     FROM solution s
     WHERE s.id = (
       SELECT t.id FROM solution t
       WHERE t.player_id = s.player_id AND ${variantPredicate[variant]}
       ORDER BY t.rank DESC, t.created_at ASC, t.id ASC LIMIT 1
     )`,
  ).toArray();
  return rows.map((row) => ({
    playerId: row.player_id,
    name: row.name,
    stars: fromStarFlags(row),
    claimed: row.claimed === 1,
    rank: row.rank,
    moveCount: row.move_count,
  }));
}

/** Flash solves read to group by their moves after the start. */
const FLASH_READ_LIMIT = 1000;

type PathRow = {
  id: string;
  player_id: string;
  name: string;
  path: string;
  move_count: number;
  total: number;
} & Record<ScoreKind, number>;

function toPathSolution(
  row: {
    id: string;
    player_id: string;
    name: string;
  } & Record<ScoreKind, number>,
): PathSolution {
  return {
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    stars: fromStarFlags(row),
  };
}

/**
 * The shortest paths in the variant, each with its first players, in one
 * query; `path` narrows it to that one path.
 */
function listPathRows(
  exec: Exec,
  variant: SolveVariant,
  { path = null, paths }: { path?: string | null; paths: number },
): PathSummary<PathSolution>[] {
  const predicate = variantPredicate[variant];
  const rows = exec<PathRow>(
    `WITH grouped AS (
       SELECT path, MIN(move_count) AS move_count, MIN(created_at) AS found_at,
              COUNT(*) AS total
       FROM solution
       WHERE ${predicate} AND (? IS NULL OR path = ?)
       GROUP BY path ORDER BY move_count, found_at, path LIMIT ?
     ), ranked AS (
       SELECT s.id, s.player_id, s.name, s.path, s.solve, s.perfect, s.first, s.flash,
              ROW_NUMBER() OVER (PARTITION BY s.path ORDER BY s.created_at, s.id) AS n
       FROM solution s
       WHERE ${predicate} AND s.path IN (SELECT path FROM grouped)
     )
     SELECT r.id, r.player_id, r.name, r.path, r.solve, r.perfect, r.first, r.flash,
            g.move_count, g.total
     FROM ranked r JOIN grouped g USING (path)
     WHERE r.n <= ?
     ORDER BY g.move_count, g.found_at, g.path, r.n`,
    path,
    path,
    paths,
    LISTED_PLAYERS + 1,
  ).toArray();

  const summaries = new Map<string, PathSummary<PathSolution>>();
  for (const row of rows) {
    const summary = summaries.get(row.path) ?? {
      canonicalKey: row.path,
      moves: row.move_count,
      count: row.total,
      solutions: [],
    };
    summary.solutions.push(toPathSolution(row));
    summaries.set(row.path, summary);
  }
  return [...summaries.values()];
}

/** Flash solves, earliest first, with every move, the start's too. */
function listFlashSolves(exec: Exec, variant: SolveVariant) {
  return exec<
    { id: string; player_id: string; name: string; moves: string } & Record<
      ScoreKind,
      number
    >
  >(
    `SELECT id, player_id, name, moves, solve, perfect, first, flash
     FROM solution WHERE ${variantPredicate[variant]}
     ORDER BY created_at, id LIMIT ?`,
    FLASH_READ_LIMIT,
  )
    .toArray()
    .map((row) => ({
      moves: decodeMoves(row.moves),
      solution: toPathSolution(row),
    }));
}

/** Flash solves grouped by their moves after the start, which the stored path includes. */
function groupFlashSolves(
  flashSolves: ReturnType<typeof listFlashSolves>,
  skip: number,
): PathSummary<PathSolution>[] {
  return getPathGroups(flashSolves, { skip }).map((group) => ({
    canonicalKey: group.canonicalKey,
    moves: group.moves,
    count: group.solutions.length,
    solutions: group.solutions.map(({ solution }) => solution),
  }));
}

/**
 * The variant's paths, shortest first, ties by who found theirs first, each
 * with its first players. `skip` is the Flash start's length: Flash paths are
 * told apart, and counted, from where play began.
 */
export function listPathGroups(
  exec: Exec,
  variant: SolveVariant,
  skip: number,
): PathSummary<PathSolution>[] {
  if (variant !== "flash") {
    return listPathRows(exec, variant, { paths: LISTED_PATHS });
  }
  return groupFlashSolves(listFlashSolves(exec, variant), skip);
}

/** The paths a player found in the variant, and the latest one with its players. */
export function readOwnPaths(
  exec: Exec,
  {
    playerId,
    variant,
    skip,
  }: { playerId: string; variant: SolveVariant; skip: number },
): { keys: string[]; latest: PathSummary<PathSolution> | null } {
  if (variant === "flash") {
    const flashSolves = listFlashSolves(exec, variant);
    const keys = [
      ...new Set(
        flashSolves
          .filter(({ solution }) => solution.playerId === playerId)
          .map(({ moves }) => getCanonicalMoveKey(moves.slice(skip))),
      ),
    ];
    const latest = groupFlashSolves(flashSolves, skip).find(
      (group) => group.canonicalKey === keys.at(-1),
    );
    return { keys, latest: latest ?? null };
  }

  const keys = exec<{ path: string }>(
    `SELECT path FROM solution
     WHERE player_id = ? AND ${variantPredicate[variant]}
     ORDER BY created_at, id`,
    playerId,
  )
    .toArray()
    .map((row) => row.path);
  const [latest] = keys.length
    ? listPathRows(exec, variant, { path: keys.at(-1), paths: 1 })
    : [];
  return { keys, latest: latest ?? null };
}
