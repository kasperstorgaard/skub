import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { toStarFlags, toStarRank } from "@/db/stars.ts";
import {
  emptyUserScore,
  SCORE_POINTS,
  type ScoreKind,
  type UserScore,
} from "@/game/score.ts";

/** The HighscoreDO's schema; `deleteAll()` drops it, and it runs again. */
export const highscoreMigrations: readonly Migration[] = [
  [
    // A player's best stars per puzzle: the truth the totals are derived from.
    // `rank` is `toStarRank`, so a better solution is a higher number.
    `CREATE TABLE best (
      player_id TEXT NOT NULL,
      slug TEXT NOT NULL,
      solve INTEGER NOT NULL,
      perfect INTEGER NOT NULL,
      first INTEGER NOT NULL,
      flash INTEGER NOT NULL,
      rank INTEGER NOT NULL,
      PRIMARY KEY (player_id, slug)
    )`,
    // Totals recomputed from `best`, kept so the ranking reads one index.
    `CREATE TABLE player (
      id TEXT PRIMARY KEY,
      name TEXT,
      solve INTEGER NOT NULL DEFAULT 0,
      perfect INTEGER NOT NULL DEFAULT 0,
      first INTEGER NOT NULL DEFAULT 0,
      flash INTEGER NOT NULL DEFAULT 0,
      points INTEGER NOT NULL DEFAULT 0
    )`,
    // Rank order: points, then first, then perfect, then id, highest first.
    "CREATE INDEX player_by_rank ON player (points DESC, first DESC, perfect DESC, id DESC)",
  ],
];

/** Bring the HighscoreDO's tables up to date. */
export function migrateHighscore(exec: Exec): void {
  migrate(exec, highscoreMigrations);
}

/** A PuzzleDO solution, as far as the all-time ranking needs it. */
export type HighscoreSolve = {
  playerId: string;
  slug: string;
  /** The solution's stars. */
  stars: ScoreKind[];
};

/**
 * Raises the player's best on the puzzle, then recomputes their totals from
 * their bests. A max, so redelivery and order change nothing. Pure on `exec`.
 */
export function projectSolve(exec: Exec, row: HighscoreSolve): void {
  const { playerId, slug, stars } = row;
  const flags = toStarFlags(stars);
  exec(
    `INSERT INTO best (player_id, slug, solve, perfect, first, flash, rank)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (player_id, slug) DO UPDATE SET
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       rank = excluded.rank
     WHERE excluded.rank > best.rank`,
    playerId,
    slug,
    flags.solve,
    flags.perfect,
    flags.first,
    flags.flash,
    toStarRank(stars),
  ).toArray();

  exec(
    `INSERT INTO player (id, solve, perfect, first, flash, points)
     SELECT player_id, SUM(solve), SUM(perfect), SUM(first), SUM(flash),
       SUM(solve) * ?2 + SUM(perfect) * ?3 + SUM(first) * ?4 + SUM(flash) * ?5
     FROM best WHERE player_id = ?1 GROUP BY player_id
     ON CONFLICT (id) DO UPDATE SET
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       points = excluded.points`,
    playerId,
    SCORE_POINTS.solve,
    SCORE_POINTS.perfect,
    SCORE_POINTS.first,
    SCORE_POINTS.flash,
  ).toArray();
}

/** Names come from a player naming themselves and from their solves. Permanent: set once; "" is no name. */
export function setPlayerName(exec: Exec, playerId: string, name: string) {
  exec(
    `INSERT INTO player (id, name) VALUES (?, NULLIF(?, ''))
     ON CONFLICT (id) DO UPDATE SET name = COALESCE(player.name, excluded.name)`,
    playerId,
    name,
  ).toArray();
}

export type HighscoreRow = {
  playerId: string;
  name: string | null;
  userScore: UserScore;
  points: number;
};

type PlayerRow = {
  id: string;
  name: string | null;
  solve: number;
  perfect: number;
  first: number;
  flash: number;
  points: number;
};

const PLAYER_COLUMNS = "id, name, solve, perfect, first, flash, points";

function toRow(row: PlayerRow): HighscoreRow {
  const { solve, perfect, first, flash } = row;
  return {
    playerId: row.id,
    name: row.name,
    userScore: { ...emptyUserScore, solve, perfect, first, flash },
    points: row.points,
  };
}

/** The top of the all-time ranking, in rank order. */
export function readTop(exec: Exec, limit: number): HighscoreRow[] {
  return exec<PlayerRow>(
    `SELECT ${PLAYER_COLUMNS} FROM player WHERE points > 0
     ORDER BY points DESC, first DESC, perfect DESC, id DESC LIMIT ?`,
    limit,
  )
    .toArray()
    .map(toRow);
}

/** A player's row and 1-based rank; null while they have no points. */
export function readRank(
  exec: Exec,
  playerId: string,
): (HighscoreRow & { rank: number }) | null {
  const [player] = exec<PlayerRow>(
    `SELECT ${PLAYER_COLUMNS} FROM player WHERE id = ? AND points > 0`,
    playerId,
  ).toArray();
  if (!player) return null;

  const [ahead] = exec<{ count: number }>(
    `SELECT COUNT(*) AS count FROM player
     WHERE points > 0 AND (points, first, perfect, id) > (?, ?, ?, ?)`,
    player.points,
    player.first,
    player.perfect,
    player.id,
  ).toArray();

  return { ...toRow(player), rank: ahead.count + 1 };
}
