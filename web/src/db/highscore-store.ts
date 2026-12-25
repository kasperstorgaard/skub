import {
  migrate,
  type DataMigration,
  type Exec,
  type Migration,
} from "@/db/sql.ts";
import { toStarFlags, toStarRank } from "@/db/stars.ts";
import type { Level } from "@/game/levels.ts";
import {
  emptyUserScore,
  SCORE_POINTS,
  type ScoreKind,
  type UserScore,
} from "@/game/score.ts";

/** The levels of a puzzle's solves stored without one. */
type StoredLevels = (slug: string) => { full: Level; flash: Level };

/** The first schema: a player's bests and totals, from before levels. */
export const unleveledMigration: Migration = [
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
];

/** The HighscoreDO's schema; `deleteAll()` drops it, and it runs again. */
export const highscoreMigrations = (
  storedLevels: StoredLevels,
): readonly (Migration | DataMigration)[] => [
  unleveledMigration,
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
  (exec) => placeStoredBests(exec, storedLevels),
];

/** Bring the HighscoreDO's tables up to date. */
export function migrateHighscore(exec: Exec, storedLevels: StoredLevels): void {
  migrate(exec, highscoreMigrations(storedLevels));
}

/** Copies the bests from before levels, which have none, to their level. */
function placeStoredBests(exec: Exec, storedLevels: StoredLevels): void {
  const slugs = exec<{ slug: string }>(
    "SELECT DISTINCT slug FROM best",
  ).toArray();
  for (const { slug } of slugs) {
    const { full, flash } = storedLevels(slug);
    exec(
      `INSERT INTO level_best
       SELECT player_id, CASE flash WHEN 1 THEN ? ELSE ? END, slug,
         solve, perfect, first, flash, rank
       FROM best WHERE slug = ?`,
      flash,
      full,
      slug,
    ).toArray();
  }
  sumTotals(exec, "TRUE");
}

/** Recomputes the totals of the bests matching `where`, per player and level. */
function sumTotals(exec: Exec, where: string, ...params: string[]): void {
  const { solve, perfect, first, flash } = SCORE_POINTS;
  exec(
    `INSERT INTO total (player_id, level, solve, perfect, first, flash, points)
     SELECT player_id, level, SUM(solve), SUM(perfect), SUM(first), SUM(flash),
       SUM(solve) * ${solve} + SUM(perfect) * ${perfect}
         + SUM(first) * ${first} + SUM(flash) * ${flash}
     FROM level_best WHERE ${where} GROUP BY player_id, level
     ON CONFLICT (player_id, level) DO UPDATE SET
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       points = excluded.points`,
    ...params,
  ).toArray();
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

  sumTotals(exec, "player_id = ? AND level = ?", playerId, level);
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

/** A player's row and 1-based rank at a level; null while they have no points. */
export function readRank(
  exec: Exec,
  playerId: string,
  level: Level,
): (HighscoreRow & { rank: number }) | null {
  const [player] = exec<TotalRow>(
    `${SELECT_TOTALS} WHERE t.player_id = ? AND t.level = ? AND t.points > 0`,
    playerId,
    level,
  ).toArray();
  if (!player) return null;

  const [ahead] = exec<{ count: number }>(
    `SELECT COUNT(*) AS count FROM total
     WHERE level = ? AND points > 0
       AND (points, first, perfect, player_id) > (?, ?, ?, ?)`,
    level,
    player.points,
    player.first,
    player.perfect,
    player.id,
  ).toArray();

  return { ...toRow(player), rank: ahead.count + 1 };
}
