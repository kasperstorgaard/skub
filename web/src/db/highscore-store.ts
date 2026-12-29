import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { fromStarFlags, toStarFlags, toStarRank } from "@/db/stars.ts";
import { LEVELS, type Level } from "@/game/levels.ts";
import {
  emptyUserScore,
  SCORE_POINTS,
  type ScoreKind,
  type UserScore,
} from "@/game/score.ts";
import type { ImportedScore } from "@/server/deno-backup.ts";

const LEVEL_HEIGHT = LEVELS.map((level, i) => `WHEN '${level}' THEN ${i}`);

/**
 * Totals from `level_best`, each puzzle at one level: the most points, the
 * higher level on a tie. Mirrors `mergeWeeklyHighscore`.
 */
function upsertTotals(where: string): string {
  const { solve, perfect, first, flash } = SCORE_POINTS;
  return `INSERT INTO player (id, solve, perfect, first, flash, points)
    SELECT player_id, SUM(solve), SUM(perfect), SUM(first), SUM(flash), SUM(points)
    FROM (
      SELECT *, ROW_NUMBER() OVER (
        PARTITION BY player_id, slug ORDER BY points DESC, height DESC
      ) AS place
      FROM (
        SELECT *,
          solve * ${solve} + perfect * ${perfect} + first * ${first} + flash * ${flash} AS points,
          CASE level ${LEVEL_HEIGHT.join(" ")} END AS height
        FROM level_best ${where}
      )
    )
    WHERE place = 1
    GROUP BY player_id
    ON CONFLICT (id) DO UPDATE SET
      solve = excluded.solve,
      perfect = excluded.perfect,
      first = excluded.first,
      flash = excluded.flash,
      points = excluded.points`;
}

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
  // One total for every level, back in `player` and its index. `total` stays,
  // unread. Each puzzle at its most points, the higher level on a tie; written
  // out, so later star changes leave this step as it ran.
  [
    "UPDATE player SET solve = 0, perfect = 0, first = 0, flash = 0, points = 0",
    `INSERT INTO player (id, solve, perfect, first, flash, points)
     SELECT player_id, SUM(solve), SUM(perfect), SUM(first), SUM(flash), SUM(points)
     FROM (
       SELECT *, ROW_NUMBER() OVER (
         PARTITION BY player_id, slug ORDER BY points DESC, height DESC
       ) AS place
       FROM (
         SELECT *, (solve + perfect + first + flash) * 50 AS points,
           CASE level WHEN 'easy' THEN 0 WHEN 'medium' THEN 1 WHEN 'hard' THEN 2 END AS height
         FROM level_best
       )
     )
     WHERE place = 1
     GROUP BY player_id
     ON CONFLICT (id) DO UPDATE SET
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       points = excluded.points`,
  ],
];

/**
 * Bring the HighscoreDO's tables up to date.
 * @lintignore Its store test builds the tables with it.
 */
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

function withoutFirst(kinds: ScoreKind[]): ScoreKind[] {
  return kinds.filter((kind) => kind !== "first");
}

/**
 * Raises the player's best stars on the puzzle at the level, and keeps a
 * pioneer from either solve, then recomputes their total from their bests.
 * Stars compare without pioneer. A max, so redelivery and order change
 * nothing. Pure on `exec`.
 */
export function projectSolve(exec: Exec, row: HighscoreSolve): void {
  const { playerId, slug, level, stars } = row;
  const [stored] = exec<Record<ScoreKind, number>>(
    `SELECT solve, perfect, first, flash FROM level_best
     WHERE player_id = ? AND level = ? AND slug = ?`,
    playerId,
    level,
    slug,
  ).toArray();

  const kept = stored ? fromStarFlags(stored) : [];
  const better =
    !stored || toStarRank(withoutFirst(stars)) > toStarRank(withoutFirst(kept));
  const merged = [
    ...withoutFirst(better ? stars : kept),
    ...(stars.includes("first") || kept.includes("first")
      ? (["first"] as const)
      : []),
  ];
  const flags = toStarFlags(merged);
  exec(
    `INSERT OR REPLACE INTO level_best
       (player_id, level, slug, solve, perfect, first, flash, rank)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    playerId,
    level,
    slug,
    flags.solve,
    flags.perfect,
    flags.first,
    flags.flash,
    toStarRank(merged),
  ).toArray();

  exec(upsertTotals("WHERE player_id = ?"), playerId).toArray();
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

const SELECT_TOTALS =
  "SELECT id, name, solve, perfect, first, flash, points FROM player";

function toRow(row: TotalRow): HighscoreRow {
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
  return exec<TotalRow>(
    `${SELECT_TOTALS} WHERE points > 0
     ORDER BY points DESC, first DESC, perfect DESC, id DESC
     LIMIT ?`,
    limit,
  )
    .toArray()
    .map(toRow);
}

/** A player's row; null while they have no points. */
export function readPlayer(exec: Exec, playerId: string): HighscoreRow | null {
  const [player] = exec<TotalRow>(
    `${SELECT_TOTALS} WHERE id = ? AND points > 0`,
    playerId,
  ).toArray();
  return player ? toRow(player) : null;
}
