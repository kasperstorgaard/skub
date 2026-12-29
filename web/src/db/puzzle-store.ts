import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { fromStarFlags, toStarFlags, toStarRank } from "@/db/stars.ts";
import type { Difficulty, FeedbackSource, Rating } from "@/game/feedback.ts";
import { getStartLength, getLevel, type Level } from "@/game/levels.ts";
import {
  LISTED_PATHS,
  LISTED_PLAYERS,
  type FoundPath,
  type PathSolution,
  type PathSummary,
} from "@/game/path-list.ts";
import { getSolveScore, type ScoreKind } from "@/game/score.ts";
import {
  decodeMoves,
  encodeMoves,
  getCanonicalMoveKey,
} from "@/game/strings.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import type { ImportedFeedback, ImportedSolve } from "@/server/deno-backup.ts";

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
  // A path's solutions in the order they were found.
  ["CREATE INDEX solution_by_path ON solution (path, created_at, id)"],
  // Feedback stored before emailing existed is not sent: the first drain stays quiet.
  ["UPDATE feedback SET pending = 0"],
  // A solve's level. Flash solves have none; rows from before levels are set on the next solve.
  [
    "ALTER TABLE solution ADD COLUMN level TEXT",
    "DROP INDEX solution_by_player_path",
    "DROP INDEX solution_claimed_path",
    // A player finds a path once per level, Flash apart from full.
    "CREATE UNIQUE INDEX solution_by_player_path ON solution (player_id, COALESCE(level, ''), path, flash)",
    // One claim per path per level; Flash never claims.
    "CREATE UNIQUE INDEX solution_claimed_path ON solution (level, path) WHERE claimed = 1",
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
  /** The level played; its start's moves lead `moves`. Flash solves have none. */
  level: Level;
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
  const { id, playerId, flash, puzzle } = input;
  const level = flash ? null : input.level;
  // Scored and claimed from after the level's start; a Flash solve is whole.
  const played = flash
    ? input.moves
    : input.moves.slice(getStartLength(puzzle.minMoves, input.level));
  const path = getCanonicalMoveKey(played);
  if (!flash) setLegacyLevel(exec, getLevel(puzzle.minMoves));

  // Decided here, once: `first` is an event the player has already seen.
  const claimed = !flash && isPathFree(exec, level, path);
  const stars = getSolveScore(puzzle, input.level, {
    moves: played.length,
    isNewPath: claimed,
    flash,
  });
  const inserted = insertSolution(exec, input, { level, path, claimed, stars });

  if (inserted) {
    return {
      id,
      isNew: true,
      isNewPath: claimed,
      stars,
      score: bestStars(exec, playerId, input.level),
    };
  }

  // A redelivery returns the stored result; a repeat under a new id finds no path.
  const stored = findSolution(exec, input, { level, path });
  const isRedelivery = stored.id === id;
  return {
    id: stored.id,
    isNew: false,
    isNewPath: isRedelivery && stored.claimed === 1,
    stars: isRedelivery
      ? fromStarFlags(stored)
      : getSolveScore(puzzle, input.level, {
          moves: played.length,
          isNewPath: false,
          flash,
        }),
    score: bestStars(exec, playerId, input.level),
  };
}

/** False when the id or the player's path is already stored. */
function insertSolution(
  exec: Exec,
  input: Pick<SolveInput, "id" | "playerId" | "name" | "moves" | "at">,
  decided: {
    level: Level | null;
    path: string;
    claimed: boolean;
    stars: ScoreKind[];
  },
): boolean {
  const { level, path, claimed, stars } = decided;
  const { id, playerId, name, moves, at } = input;
  const flags = toStarFlags(stars);
  return (
    exec(
      `INSERT INTO solution
         (id, player_id, name, moves, move_count, level, path, solve, perfect, first, flash, rank, claimed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING RETURNING id`,
      id,
      playerId,
      name,
      encodeMoves(moves),
      moves.length,
      level,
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

export type ImportInput = {
  /** One puzzle's solves from the old app, oldest first. */
  solves: readonly ImportedSolve[];
  puzzle: Pick<Puzzle, "minMoves">;
};

export type ImportResult = { added: number; skipped: number };

/**
 * Stores past solves; a repeat changes nothing. Pure on `exec`: the caller
 * wraps it in `transactionSync` and arms the alarm.
 */
export function importSolves(
  exec: Exec,
  { solves, puzzle }: ImportInput,
): ImportResult {
  setLegacyLevel(exec, getLevel(puzzle.minMoves));
  let added = 0;
  for (const imported of solves) {
    if (importSolve(exec, imported, puzzle)) added++;
  }
  return { added, skipped: solves.length - added };
}

export type SolvesCheck = { missing: number; repeats: number };

/**
 * How past solves are stored: by their player, at their level. Under another
 * id it is a repeat of the path; else it is missing.
 */
export function checkSolves(
  exec: Exec,
  solves: readonly ImportedSolve[],
): SolvesCheck {
  let missing = 0;
  let repeats = 0;
  for (const { id, playerId, moves, flash, level } of solves) {
    const [stored] = exec<{ id: string }>(
      `SELECT id FROM solution
       WHERE player_id = ? AND level IS ? AND path = ? AND flash = ?`,
      playerId ?? `unknown:${id}`,
      level,
      getCanonicalMoveKey(moves),
      flash ? 1 : 0,
    ).toArray();
    if (!stored) missing++;
    else if (stored.id !== id) repeats++;
  }
  return { missing, repeats };
}

/** False when the id or the player's path is already stored. */
function importSolve(
  exec: Exec,
  imported: ImportedSolve,
  puzzle: ImportInput["puzzle"],
): boolean {
  const { id, moves, flash, isFirst, level } = imported;
  // A full solve has the puzzle's own level, which has no start to leave out.
  const path = getCanonicalMoveKey(moves);
  // `first` is the old app's: the player has already seen it.
  const stars = getSolveScore(puzzle, level ?? getLevel(puzzle.minMoves), {
    moves: moves.length,
    isNewPath: isFirst,
    flash,
  });
  // One each: under a shared id, a second solve of a path would be dropped
  const playerId = imported.playerId ?? `unknown:${id}`;
  if (isFirst && level) dropRepeat(exec, { id, playerId, level, path });
  const inserted = insertSolution(
    exec,
    { ...imported, playerId },
    { level, path, claimed: false, stars },
  );
  if (!inserted) return false;

  if (level) claimPath(exec, { id, level, path, isFirst });
  // Nobody to pass it on to.
  if (imported.playerId === null) {
    exec("UPDATE solution SET pending = 0 WHERE id = ?", id).toArray();
  }
  return true;
}

/**
 * The player's later find of a path they were first to gives way to the
 * imported first. Its projections stay, outranked by the first's.
 */
function dropRepeat(
  exec: Exec,
  {
    id,
    playerId,
    level,
    path,
  }: { id: string; playerId: string; level: Level; path: string },
): void {
  exec(
    `DELETE FROM solution
     WHERE player_id = ? AND level = ? AND path = ? AND flash = 0
       AND first = 0 AND claimed = 0
       AND NOT EXISTS (SELECT 1 FROM solution WHERE id = ?)`,
    playerId,
    level,
    path,
    id,
  ).toArray();
}

/** A first takes its path over; any other only claims a free one. */
function claimPath(
  exec: Exec,
  {
    id,
    level,
    path,
    isFirst,
  }: { id: string; level: Level; path: string; isFirst: boolean },
): void {
  if (isFirst) {
    // Released before it is taken: the index allows one claim.
    exec(
      "UPDATE solution SET claimed = 0 WHERE level = ? AND path = ? AND claimed = 1",
      level,
      path,
    ).toArray();
  } else if (!isPathFree(exec, level, path)) {
    return;
  }
  exec("UPDATE solution SET claimed = 1 WHERE id = ?", id).toArray();
}

/** Rows from before levels were the authored board's: give them its level. */
function setLegacyLevel(exec: Exec, level: Level): void {
  exec(
    "UPDATE solution SET level = ? WHERE level IS NULL AND flash = 0",
    level,
  ).toArray();
}

/** No solve has claimed this path at the level yet. */
function isPathFree(exec: Exec, level: Level | null, path: string): boolean {
  const [row] = exec<{ free: number }>(
    "SELECT NOT EXISTS (SELECT 1 FROM solution WHERE level IS ? AND path = ? AND claimed = 1) AS free",
    level,
    path,
  ).toArray();
  return row.free === 1;
}

function findSolution(
  exec: Exec,
  input: SolveInput,
  { level, path }: { level: Level | null; path: string },
): StoredSolution {
  const { id, playerId, flash } = input;
  const [stored] = exec<StoredSolution>(
    `SELECT id, claimed, solve, perfect, first, flash FROM solution
     WHERE id = ? OR (player_id = ? AND level IS ? AND path = ? AND flash = ?)
     ORDER BY id = ? DESC LIMIT 1`,
    id,
    playerId,
    level,
    path,
    flash ? 1 : 0,
    id,
  ).toArray();
  return stored;
}

/**
 * A player's best stars on this puzzle at a level: their best single
 * solution's. Flash solves count until Flash goes.
 */
function bestStars(exec: Exec, playerId: string, level: Level): ScoreKind[] {
  const [best] = exec<Record<ScoreKind, number>>(
    `SELECT solve, perfect, first, flash FROM solution
     WHERE player_id = ? AND (level = ? OR flash = 1)
     ORDER BY rank DESC LIMIT 1`,
    playerId,
    level,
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

/** Past feedback: never pending, so the outbox emails none of it again. */
export function importFeedback(
  exec: Exec,
  feedback: readonly ImportedFeedback[],
): void {
  for (const item of feedback) {
    const { id, playerId, difficulty, liked, message, source, at } = item;
    exec(
      `INSERT INTO feedback
         (id, player_id, difficulty, liked, message, source, created_at, pending)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)
       ON CONFLICT DO NOTHING`,
      id,
      playerId,
      difficulty ?? null,
      liked === undefined ? null : Number(liked),
      message ?? null,
      source,
      at,
    ).toArray();
  }
}

/** The player of each past feedback that isn't stored as theirs. */
export function checkFeedback(
  exec: Exec,
  feedback: readonly ImportedFeedback[],
): string[] {
  return feedback
    .filter(
      ({ id, playerId }) =>
        exec(
          "SELECT 1 FROM feedback WHERE id = ? AND player_id = ?",
          id,
          playerId,
        ).toArray().length === 0,
    )
    .map(({ playerId }) => playerId);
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

export type BestSolve = {
  playerId: string;
  name: string;
  level: Level;
  stars: ScoreKind[];
  claimed: boolean;
  rank: number;
  moveCount: number;
};

/**
 * Each player's best solve on this puzzle at each level they solved: most
 * stars, the earlier on a tie. `stored` places the solves without a level,
 * Flash ones included. The SQL mirrors `getSolveLevel`.
 */
export function listBestSolves(
  exec: Exec,
  stored: { full: Level; flash: Level },
): BestSolve[] {
  const rows = exec<
    {
      player_id: string;
      name: string;
      at_level: Level;
      claimed: number;
      rank: number;
      move_count: number;
    } & Record<ScoreKind, number>
  >(
    `WITH leveled AS (
       SELECT *, COALESCE(level, CASE flash WHEN 1 THEN ? ELSE ? END) AS at_level
       FROM solution
     ), placed AS (
       SELECT *, ROW_NUMBER() OVER (
         PARTITION BY player_id, at_level ORDER BY rank DESC, created_at, id
       ) AS place
       FROM leveled
     )
     SELECT player_id, name, at_level, solve, perfect, first, flash, claimed,
            rank, move_count
     FROM placed WHERE place = 1`,
    stored.flash,
    stored.full,
  ).toArray();
  return rows.map((row) => ({
    playerId: row.player_id,
    name: row.name,
    level: row.at_level,
    stars: fromStarFlags(row),
    claimed: row.claimed === 1,
    rank: row.rank,
    moveCount: row.move_count,
  }));
}

type PathRow = {
  id: string;
  player_id: string;
  name: string;
  path: string;
  move_count: number;
  total: number;
} & Record<ScoreKind, number>;

function toPathSolution(
  row: { id: string; player_id: string; name: string } & Record<
    ScoreKind,
    number
  >,
): PathSolution {
  return {
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    stars: fromStarFlags(row),
  };
}

/** Full solves at a level; a row from before levels counts at the authored one. */
function levelPredicate(level: Level, minMoves: number): string {
  return `flash = 0 AND COALESCE(level, '${getLevel(minMoves)}') = '${level}'`;
}

/** A level's board: its solves, and the start moves left out of their count. */
export type LevelBoard = { level: Level; minMoves: number };

/**
 * The level's shortest paths, each with its first players, in one query;
 * `path` narrows it to that one path.
 */
function listPathRows(
  exec: Exec,
  { level, minMoves }: LevelBoard,
  { path = null, paths }: { path?: string | null; paths: number },
): PathSummary<PathSolution>[] {
  const predicate = levelPredicate(level, minMoves);
  // Every solve at a level shares its start.
  const skip = getStartLength(minMoves, level);
  const rows = exec<PathRow>(
    `WITH grouped AS (
       SELECT path, MIN(move_count) AS move_count, MIN(created_at) AS found_at,
              COUNT(*) AS total
       FROM solution
       WHERE ${predicate} AND (? IS NULL OR path = ?)
       GROUP BY path ORDER BY move_count, found_at, path LIMIT ?
     )
     SELECT s.id, s.player_id, s.name, s.path, s.solve, s.perfect, s.first, s.flash,
            g.move_count, g.total
     FROM grouped g
     JOIN solution s ON s.id IN (
       SELECT t.id FROM solution t
       WHERE t.path = g.path AND ${predicate}
       ORDER BY t.created_at, t.id LIMIT ?
     )
     ORDER BY g.move_count, g.found_at, g.path, s.created_at, s.id`,
    path,
    path,
    paths,
    LISTED_PLAYERS + 1,
  ).toArray();

  const summaries = new Map<string, PathSummary<PathSolution>>();
  for (const row of rows) {
    const summary = summaries.get(row.path) ?? {
      canonicalKey: row.path,
      moves: row.move_count - skip,
      count: row.total,
      solutions: [],
    };
    summary.solutions.push(toPathSolution(row));
    summaries.set(row.path, summary);
  }
  return [...summaries.values()];
}

/** The level's paths, shortest first, ties by who found theirs first, each with its first players. */
export function listPathGroups(
  exec: Exec,
  board: LevelBoard,
): PathSummary<PathSolution>[] {
  return listPathRows(exec, board, { paths: LISTED_PATHS });
}

/** The paths a player found at the level, with their stars, and the latest path with its players. */
export function readOwnPaths(
  exec: Exec,
  { playerId, ...board }: LevelBoard & { playerId: string },
): { found: FoundPath[]; latest: PathSummary<PathSolution> | null } {
  const found = exec<{ path: string } & Record<ScoreKind, number>>(
    `SELECT path, solve, perfect, first, flash FROM solution
     WHERE player_id = ? AND ${levelPredicate(board.level, board.minMoves)}
     ORDER BY created_at, id`,
    playerId,
  )
    .toArray()
    .map((row) => ({ canonicalKey: row.path, stars: fromStarFlags(row) }));
  const [latest] = found.length
    ? listPathRows(exec, board, { path: found.at(-1)?.canonicalKey, paths: 1 })
    : [];
  return { found, latest: latest ?? null };
}

/**
 * A player's own Flash solves as one-player paths, shortest first. `skip` is
 * the Flash start's length, left out of the count.
 */
export function readOwnFlashPaths(
  exec: Exec,
  { playerId, skip }: { playerId: string; skip: number },
): PathSummary<PathSolution>[] {
  return exec<
    {
      id: string;
      player_id: string;
      name: string;
      path: string;
      move_count: number;
    } & Record<ScoreKind, number>
  >(
    `SELECT id, player_id, name, path, move_count, solve, perfect, first, flash
     FROM solution WHERE player_id = ? AND flash = 1
     ORDER BY move_count, created_at, id`,
    playerId,
  )
    .toArray()
    .map((row) => ({
      canonicalKey: row.path,
      moves: row.move_count - skip,
      count: 1,
      solutions: [toPathSolution(row)],
    }));
}

export type StoredSolve = {
  id: string;
  playerId: string;
  name: string;
  /** The whole solve: a Flash start's moves included. */
  moves: Move[];
  flash: boolean;
  /** Null for a Flash solve, and for a row from before levels: the authored one. */
  level: Level | null;
  stars: ScoreKind[];
};

/** One solution by id, or `undefined` when there is none. */
export function readSolution(exec: Exec, id: string): StoredSolve | undefined {
  const [row] = exec<
    {
      id: string;
      player_id: string;
      name: string;
      moves: string;
      level: Level | null;
    } & Record<ScoreKind, number>
  >(
    `SELECT id, player_id, name, moves, level, solve, perfect, first, flash
     FROM solution WHERE id = ?`,
    id,
  ).toArray();
  if (!row) return undefined;
  return {
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    moves: decodeMoves(row.moves),
    flash: row.flash === 1,
    level: row.level,
    stars: fromStarFlags(row),
  };
}
