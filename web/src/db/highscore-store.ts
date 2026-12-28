import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { toStarFlags, toStarRank } from "@/db/stars.ts";
import type { Level } from "@/game/levels.ts";
import {
  emptyUserScore,
  SCORE_POINTS,
  type ScoreKind,
  type UserScore,
} from "@/game/score.ts";
import type { ImportedScore } from "@/server/deno-backup.ts";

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
  // Bests and totals per level. `best` and `player`'s totals stay as they were,
  // unread; `player` keeps the names.
  [
    `CREATE TABLE level_best (
      player_id TEXT NOT NULL,
      level TEXT NOT NULL,
      slug TEXT NOT NULL,
      solve INTEGER NOT NULL,
      perfect INTEGER NOT NULL,
      first INTEGER NOT NULL,
      flash INTEGER NOT NULL,
      rank INTEGER NOT NULL,
      PRIMARY KEY (player_id, level, slug)
    )`,
    `CREATE TABLE total (
      player_id TEXT NOT NULL,
      level TEXT NOT NULL,
      solve INTEGER NOT NULL,
      perfect INTEGER NOT NULL,
      first INTEGER NOT NULL,
      flash INTEGER NOT NULL,
      points INTEGER NOT NULL,
      PRIMARY KEY (player_id, level)
    )`,
    // Rank order within a level.
    "CREATE INDEX total_by_rank ON total (level, points DESC, first DESC, perfect DESC, player_id DESC)",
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
  /** The level it counts at. */
  level: Level;
  /** The solution's stars. */
  stars: ScoreKind[];
};

/**
 * Raises the player's best on the puzzle at the level, then recomputes their
 * total there from their bests. A max, so redelivery and order change nothing.
 * Pure on `exec`.
 */
export function projectSolve(exec: Exec, row: HighscoreSolve): void {
  const { playerId, slug, level, stars } = row;
  const flags = toStarFlags(stars);
  exec(
    `INSERT INTO level_best
       (player_id, level, slug, solve, perfect, first, flash, rank)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (player_id, level, slug) DO UPDATE SET
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       rank = excluded.rank
     WHERE excluded.rank > level_best.rank`,
    playerId,
    level,
    slug,
    flags.solve,
    flags.perfect,
    flags.first,
    flags.flash,
    toStarRank(stars),
  ).toArray();

  exec(
    `INSERT INTO total (player_id, level, solve, perfect, first, flash, points)
     SELECT player_id, level, SUM(solve), SUM(perfect), SUM(first), SUM(flash),
       SUM(solve) * ?3 + SUM(perfect) * ?4 + SUM(first) * ?5 + SUM(flash) * ?6
     FROM level_best WHERE player_id = ?1 AND level = ?2
     GROUP BY player_id, level
     ON CONFLICT (player_id, level) DO UPDATE SET
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       points = excluded.points`,
    playerId,
    level,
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

/** The old app's names, over any set here. */
export function importPlayerNames(
  exec: Exec,
  players: readonly { id: string; name: string }[],
): void {
  for (const { id, name } of players) {
    exec(
      `INSERT INTO player (id, name) VALUES (?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name
       WHERE name IS NOT excluded.name`,
      id,
      name,
    ).toArray();
  }
}

/** The players of the scores that differ, one per differing score. */
export type ScoresCheck = { lower: string[]; higher: string[] };

/**
 * Old stars against the ranking's. The old app has one best per puzzle, so a
 * puzzle's levels count as one here.
 */
export function compareScores(
  exec: Exec,
  scores: readonly ImportedScore[],
): ScoresCheck {
  const result: ScoresCheck = { lower: [], higher: [] };
  for (const { playerId, slug, kinds } of scores) {
    const [best] = exec<{ rank: number | null }>(
      "SELECT MAX(rank) AS rank FROM level_best WHERE player_id = ? AND slug = ?",
      playerId,
      slug,
    ).toArray();
    const expected = toStarRank(kinds);
    if ((best.rank ?? 0) < expected) result.lower.push(playerId);
    if ((best.rank ?? 0) > expected) result.higher.push(playerId);
  }
  return result;
}

/** The players whose ranking name isn't the old app's. */
export function listWrongNames(
  exec: Exec,
  players: readonly { id: string; name: string }[],
): string[] {
  return players
    .filter(({ id, name }) => {
      const rows = exec(
        "SELECT 1 FROM player WHERE id = ? AND name = ?",
        id,
        name,
      ).toArray();
      return rows.length === 0;
    })
    .map(({ id }) => id);
}

export type HighscoreRow = {
  playerId: string;
  name: string | null;
  userScore: UserScore;
  points: number;
};

type TotalRow = {
  id: string;
  name: string | null;
  solve: number;
  perfect: number;
  first: number;
  flash: number;
  points: number;
};

const SELECT_TOTALS = `SELECT t.player_id AS id, p.name, t.solve, t.perfect,
     t.first, t.flash, t.points
   FROM total t LEFT JOIN player p ON p.id = t.player_id`;

function toRow(row: TotalRow): HighscoreRow {
  const { solve, perfect, first, flash } = row;
  return {
    playerId: row.id,
    name: row.name,
    userScore: { ...emptyUserScore, solve, perfect, first, flash },
    points: row.points,
  };
}

/** The top of a level's all-time ranking, in rank order. */
export function readTop(
  exec: Exec,
  level: Level,
  limit: number,
): HighscoreRow[] {
  return exec<TotalRow>(
    `${SELECT_TOTALS} WHERE t.level = ? AND t.points > 0
     ORDER BY t.points DESC, t.first DESC, t.perfect DESC, t.player_id DESC
     LIMIT ?`,
    level,
    limit,
  )
    .toArray()
    .map(toRow);
}

/** A player's row at a level; null while they have no points there. */
export function readPlayer(
  exec: Exec,
  playerId: string,
  level: Level,
): HighscoreRow | null {
  const [player] = exec<TotalRow>(
    `${SELECT_TOTALS} WHERE t.player_id = ? AND t.level = ? AND t.points > 0`,
    playerId,
    level,
  ).toArray();
  return player ? toRow(player) : null;
}
