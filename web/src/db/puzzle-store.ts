import { migrate, type Exec, type Migration } from "#/db/sql.ts";
import {
  decodeScoreKinds,
  encodeScoreKinds,
  getSolveScore,
  withEarned,
  type ScoreKind,
} from "#/game/score.ts";
import { encodeMoves, getCanonicalMoveKey } from "#/game/strings.ts";
import type { Move, Puzzle } from "#/game/types.ts";

/** The PuzzleDO's schema; `deleteAll()` drops it, and it runs again. */
const puzzleMigrations: readonly Migration[] = [
  [
    `CREATE TABLE solution (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      moves TEXT NOT NULL,
      path TEXT NOT NULL,
      flash INTEGER NOT NULL,
      first INTEGER NOT NULL DEFAULT 0,
      stars INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      pending INTEGER NOT NULL DEFAULT 1
    )`,
    // A player finds a path once, Flash apart from full.
    "CREATE UNIQUE INDEX solution_by_player_path ON solution (player_id, path, flash)",
    "CREATE INDEX solution_pending ON solution (pending) WHERE pending = 1",
    `CREATE TABLE path_group (
      path TEXT PRIMARY KEY,
      first_solution_id TEXT NOT NULL,
      count INTEGER NOT NULL
    )`,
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

type SolutionRow = {
  id: string;
  first: number;
  stars: number;
};

/**
 * Stores a solve, claims its path, and flags it for the outbox. Pure on
 * `exec`: the caller wraps it in `transactionSync` and arms the alarm.
 */
export function solve(exec: Exec, input: SolveInput): SolveResult {
  const { id, playerId, flash, moves, puzzle } = input;
  const path = getCanonicalMoveKey(moves);

  if (!insertSolution(exec, input, path)) {
    // A redelivery returns the stored result; a repeat under a new id finds no path.
    const stored = findSolution(exec, input, path);
    const isRedelivery = stored.id === id;
    return {
      id: stored.id,
      isNew: false,
      isNewPath: isRedelivery && stored.first === 1,
      stars: isRedelivery
        ? decodeScoreKinds(stored.stars)
        : getSolveScore(puzzle, {
            moves: moves.length,
            isNewPath: false,
            flash,
          }),
      score: bestStars(exec, playerId),
    };
  }

  // Flash solves are off the leaderboard, so they find no path.
  const isNewPath = !flash && claimPath(exec, path, id);
  const stars = getSolveScore(puzzle, {
    moves: moves.length,
    isNewPath,
    flash,
  });
  exec(
    "UPDATE solution SET first = ?, stars = ? WHERE id = ?",
    isNewPath ? 1 : 0,
    encodeScoreKinds(stars),
    id,
  ).toArray();

  return {
    id,
    isNew: true,
    isNewPath,
    stars,
    score: bestStars(exec, playerId),
  };
}

/** False when the id or the player's path is already stored. */
function insertSolution(exec: Exec, input: SolveInput, path: string): boolean {
  const { id, playerId, name, moves, flash, at } = input;
  return (
    exec(
      `INSERT INTO solution (id, player_id, name, moves, path, flash, stars, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT DO NOTHING RETURNING id`,
      id,
      playerId,
      name,
      encodeMoves(moves),
      path,
      flash ? 1 : 0,
      at,
    ).toArray().length > 0
  );
}

function findSolution(
  exec: Exec,
  input: SolveInput,
  path: string,
): SolutionRow {
  const { id, playerId, flash } = input;
  const [stored] = exec<SolutionRow>(
    `SELECT id, first, stars FROM solution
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

/** Counts the solve in its path's group; true when it created the group. */
function claimPath(exec: Exec, path: string, id: string): boolean {
  const [group] = exec<{ first_solution_id: string }>(
    `INSERT INTO path_group (path, first_solution_id, count) VALUES (?, ?, 1)
     ON CONFLICT (path) DO UPDATE SET count = count + 1
     RETURNING first_solution_id`,
    path,
    id,
  ).toArray();
  return group.first_solution_id === id;
}

/** A player's best stars on this puzzle: their best single solution's. */
function bestStars(exec: Exec, playerId: string): ScoreKind[] {
  const rows = exec<{ stars: number }>(
    "SELECT stars FROM solution WHERE player_id = ? ORDER BY rowid",
    playerId,
  ).toArray();
  return rows.reduce<ScoreKind[]>(
    (best, row) => withEarned(best, decodeScoreKinds(row.stars)),
    [],
  );
}
