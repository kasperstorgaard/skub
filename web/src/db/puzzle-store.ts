import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { toStarFlags, toStarRank } from "@/db/stars.ts";
import type { FeedbackSource, Rating } from "@/game/feedback.ts";
import { getStartLength, getLevel, type Level } from "@/game/levels.ts";
import {
  type FoundPath,
  LISTED_PATHS,
  LISTED_PLAYERS,
  type PathSolution,
  type PathSummary,
} from "@/game/path-list.ts";
import type { Region } from "@/game/region.ts";
import { getImportedScore, getSolveScore, type Score } from "@/game/score.ts";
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
  // Several claims per path: the limit is counted in the solve, no longer the index's.
  [
    "DROP INDEX solution_claimed_path",
    "CREATE INDEX solution_claims_by_path ON solution (level, path) WHERE claimed = 1",
  ],
  // A solve's stars as a count beside its pioneer flag; the old columns stay, unread.
  // A Flash row reads as one solve, plus perfect when it has it.
  [
    "ALTER TABLE solution ADD COLUMN stars INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE solution ADD COLUMN pioneer INTEGER NOT NULL DEFAULT 0",
    "UPDATE solution SET stars = MAX(solve, flash) + perfect, pioneer = first",
  ],
  // The old Flash solves are gone, with the column that flagged them. They never
  // claimed a path, so nothing else here derives from them.
  [
    "DELETE FROM solution WHERE flash = 1",
    "DROP INDEX solution_by_player_path",
    "ALTER TABLE solution DROP COLUMN flash",
    "CREATE UNIQUE INDEX solution_by_player_path ON solution (player_id, COALESCE(level, ''), path)",
  ],
  // The region a solve was made from; null before regions, or when unknown.
  ["ALTER TABLE solution ADD COLUMN region TEXT"],
  // What the region was derived from, and the country, kept so regions can be redrawn.
  [
    "ALTER TABLE solution ADD COLUMN country TEXT",
    "ALTER TABLE solution ADD COLUMN timezone TEXT",
  ],
];

/**
 * Bring a PuzzleDO's tables up to date.
 * @lintignore Its store test builds the tables with it.
 */
export function migratePuzzle(exec: Exec): void {
  migrate(exec, puzzleMigrations);
}

/** A row's star count beside its pioneer flag. */
export type StarCount = { stars: number; pioneer: number };

/** A stored row as a score. */
export function fromStarRow(row: StarCount): Score {
  return { stars: row.stars, pioneer: row.pioneer === 1 };
}

export type SolveInput = {
  /** Made by the client, so a redelivered solve is the same solve. */
  id: string;
  playerId: string;
  name: string;
  /** The whole solve, the level's start's moves included. */
  moves: Move[];
  /** The level played; its start's moves lead `moves`. */
  level: Level;
  /** Epoch ms. */
  at: number;
  puzzle: Pick<Puzzle, "minMoves">;
  /** How many players claim a path in each region, the first ones; unset, one. */
  pathLimit?: number;
  /** Where the solve was made from; unset, every claim on the path counts. */
  region?: Region;
  /** ISO 3166-1 alpha-2; stored, not read. */
  country?: string;
  /** IANA name; stored, not read. */
  timezone?: string;
};

export type SolveResult = {
  id: string;
  /** False when the solve was already stored: nothing changed. */
  isNew: boolean;
  /** This solve claimed its path. */
  isNewPath: boolean;
  /** This solve's score, for the progress cookie. */
  score: Score;
};

type StoredSolution = { id: string; claimed: number } & StarCount;

/**
 * Stores a solve, claims its path, and flags it for the outbox. Pure on
 * `exec`: the caller wraps it in `transactionSync` and arms the alarm.
 */
export function solve(exec: Exec, input: SolveInput): SolveResult {
  const { id, level, puzzle } = input;
  // Scored and claimed from after the level's start.
  const played = input.moves.slice(getStartLength(puzzle.minMoves, level));
  const path = getCanonicalMoveKey(played);
  setLegacyLevel(exec, getLevel(puzzle.minMoves));

  // Decided here, once: `first` is an event the player has already seen.
  const claims = countClaims(exec, { level, path, region: input.region });
  const claimed = claims < (input.pathLimit ?? 1);
  const score = getSolveScore(puzzle, level, {
    moves: played.length,
    isNewPath: claimed,
  });
  const inserted = insertSolution(exec, input, { level, path, claimed, score });

  if (inserted) {
    return {
      id,
      isNew: true,
      isNewPath: claimed,
      score,
    };
  }

  // A redelivery returns the stored result; a repeat under a new id finds no path.
  const stored = findSolution(exec, input, { level, path });
  const isRedelivery = stored.id === id;
  return {
    id: stored.id,
    isNew: false,
    isNewPath: isRedelivery && stored.claimed === 1,
    score: isRedelivery
      ? fromStarRow(stored)
      : getSolveScore(puzzle, level, {
          moves: played.length,
          isNewPath: false,
        }),
  };
}

/** False when the id or the player's path is already stored. */
function insertSolution(
  exec: Exec,
  input: Omit<SolveInput, "level" | "puzzle" | "pathLimit">,
  decided: {
    level: Level | null;
    path: string;
    claimed: boolean;
    score: Score;
  },
): boolean {
  const { level, path, claimed, score } = decided;
  const { id, playerId, name, moves, at, region, country, timezone } = input;
  const flags = toStarFlags(score);
  const stars = score.stars;
  return (
    exec(
      `INSERT INTO solution
         (id, player_id, name, moves, move_count, level, path, solve, perfect, first, rank, claimed, created_at, stars, pioneer, region, country, timezone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      toStarRank(score),
      claimed ? 1 : 0,
      at,
      stars,
      score.pioneer ? 1 : 0,
      region ?? null,
      country ?? null,
      timezone ?? null,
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
  for (const { id, playerId, moves, level } of solves) {
    const [stored] = exec<{ id: string }>(
      `SELECT id FROM solution
       WHERE player_id = ? AND level IS ? AND path = ?`,
      playerId ?? `unknown:${id}`,
      level,
      getCanonicalMoveKey(moves),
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
  const { id, moves, isFirst, level } = imported;
  // A full solve has the puzzle's own level, which has no start to leave out.
  const path = getCanonicalMoveKey(moves);
  // `first` is the old app's: the player has already seen it.
  const score = getImportedScore(puzzle, { moves: moves.length, isFirst });
  // One each: under a shared id, a second solve of a path would be dropped
  const playerId = imported.playerId ?? `unknown:${id}`;
  if (isFirst) dropRepeat(exec, { id, playerId, level, path });
  const inserted = insertSolution(
    exec,
    { ...imported, playerId },
    { level, path, claimed: false, score },
  );
  if (!inserted) return false;

  claimPath(exec, { id, level, path, isFirst });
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
     WHERE player_id = ? AND level = ? AND path = ?
       AND pioneer = 0 AND claimed = 0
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
    // The old app's first is the path's one claim: the others are released.
    exec(
      "UPDATE solution SET claimed = 0 WHERE level = ? AND path = ? AND claimed = 1",
      level,
      path,
    ).toArray();
  } else if (countClaims(exec, { level, path }) > 0) {
    return;
  }
  exec("UPDATE solution SET claimed = 1 WHERE id = ?", id).toArray();
}

/** Rows from before levels were the authored board's: give them its level. */
function setLegacyLevel(exec: Exec, level: Level): void {
  exec("UPDATE solution SET level = ? WHERE level IS NULL", level).toArray();
}

/**
 * The claims on this path at the level that count in a region: its own and
 * those with none. Without a region, all of them.
 */
function countClaims(
  exec: Exec,
  {
    level,
    path,
    region = null,
  }: { level: Level | null; path: string; region?: Region | null },
): number {
  const [row] = exec<{ claims: number }>(
    `SELECT COUNT(*) AS claims FROM solution
     WHERE level IS ? AND path = ? AND claimed = 1
       AND (? IS NULL OR region IS NULL OR region = ?)`,
    level,
    path,
    region,
    region,
  ).toArray();
  return row.claims;
}

function findSolution(
  exec: Exec,
  input: SolveInput,
  { level, path }: { level: Level | null; path: string },
): StoredSolution {
  const { id, playerId } = input;
  const [stored] = exec<StoredSolution>(
    `SELECT id, claimed, stars, pioneer FROM solution
     WHERE id = ? OR (player_id = ? AND level IS ? AND path = ?)
     ORDER BY id = ? DESC LIMIT 1`,
    id,
    playerId,
    level,
    path,
    id,
  ).toArray();
  return stored;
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

export type BestSolve = {
  playerId: string;
  name: string;
  level: Level;
  score: Score;
  claimed: boolean;
  rank: number;
  moveCount: number;
};

/**
 * Each player's best solve on this puzzle at each level they solved: most
 * stars without pioneer (worth 5 of `rank`), the earlier on a tie, with the
 * pioneer of any solve at that level. `authored` places the solves without a
 * level. The SQL mirrors `getSolveLevel`.
 */
export function listBestSolves(exec: Exec, authored: Level): BestSolve[] {
  const rows = exec<
    {
      player_id: string;
      name: string;
      at_level: Level;
      claimed: number;
      rank: number;
      move_count: number;
    } & StarCount
  >(
    `WITH leveled AS (
       SELECT *, COALESCE(level, ?) AS at_level
       FROM solution
     ), placed AS (
       SELECT *, ROW_NUMBER() OVER (
         PARTITION BY player_id, at_level ORDER BY rank - 5 * pioneer DESC, created_at, id
       ) AS place,
       MAX(pioneer) OVER (PARTITION BY player_id, at_level) AS any_first
       FROM leveled
     )
     SELECT player_id, name, at_level, stars, any_first AS pioneer,
            claimed, rank + 5 * (any_first - pioneer) AS rank, move_count
     FROM placed WHERE place = 1`,
    authored,
  ).toArray();
  return rows.map((row) => ({
    playerId: row.player_id,
    name: row.name,
    level: row.at_level,
    score: fromStarRow(row),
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
  region: Region | null;
} & StarCount;

function toPathSolution(
  row: Pick<PathRow, "id" | "player_id" | "name" | "region"> & StarCount,
): PathSolution {
  return {
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    score: fromStarRow(row),
    region: row.region ?? undefined,
  };
}

/** Full solves at a level; a row from before levels counts at the authored one. Binds `levelParams`. */
const LEVEL_PREDICATE = "COALESCE(level, ?) = ?";

function levelParams(level: Level, minMoves: number): [Level, Level] {
  return [getLevel(minMoves), level];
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
  const atLevel = levelParams(level, minMoves);
  // Every solve at a level shares its start.
  const skip = getStartLength(minMoves, level);
  const rows = exec<PathRow>(
    `WITH grouped AS (
       SELECT path, MIN(move_count) AS move_count, MIN(created_at) AS found_at,
              COUNT(*) AS total
       FROM solution
       WHERE ${LEVEL_PREDICATE} AND (? IS NULL OR path = ?)
       GROUP BY path ORDER BY move_count, found_at, path LIMIT ?
     )
     SELECT s.id, s.player_id, s.name, s.path, s.stars, s.pioneer,
            s.region, g.move_count, g.total
     FROM grouped g
     JOIN solution s ON s.id IN (
       SELECT t.id FROM solution t
       WHERE t.path = g.path AND ${LEVEL_PREDICATE}
       ORDER BY t.created_at, t.id LIMIT ?
     )
     ORDER BY g.move_count, g.found_at, g.path, s.created_at, s.id`,
    ...atLevel,
    path,
    path,
    paths,
    ...atLevel,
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

/** The paths a player found at the level, with their stars and regions, and the latest path with its players. */
export function readOwnPaths(
  exec: Exec,
  { playerId, ...board }: LevelBoard & { playerId: string },
): { found: FoundPath[]; latest: PathSummary<PathSolution> | null } {
  const found = exec<{ path: string; region: Region | null } & StarCount>(
    `SELECT path, stars, pioneer, region FROM solution
     WHERE player_id = ? AND ${LEVEL_PREDICATE}
     ORDER BY created_at, id`,
    playerId,
    ...levelParams(board.level, board.minMoves),
  )
    .toArray()
    .map((row) => ({
      canonicalKey: row.path,
      score: fromStarRow(row),
      region: row.region ?? undefined,
    }));
  const [latest] = found.length
    ? listPathRows(exec, board, { path: found.at(-1)?.canonicalKey, paths: 1 })
    : [];
  return { found, latest: latest ?? null };
}

export type StoredSolve = {
  id: string;
  playerId: string;
  name: string;
  /** The whole solve, the level's start's moves included. */
  moves: Move[];
  /** Null for a row from before levels: the authored one. */
  level: Level | null;
  score: Score;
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
    } & StarCount
  >(
    `SELECT id, player_id, name, moves, level, stars, pioneer
     FROM solution WHERE id = ?`,
    id,
  ).toArray();
  if (!row) return undefined;
  return {
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    moves: decodeMoves(row.moves),
    level: row.level,
    score: fromStarRow(row),
  };
}
