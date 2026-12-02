import { migrate, type Exec, type Migration } from "#/db/sql.ts";
import {
  decodeScoreKinds,
  emptyUserScore,
  encodeScoreKinds,
  getProgressScore,
  getTotalScore,
  withEarned,
  type UserScore,
} from "#/game/score.ts";

/** The HighscoreDO's schema; `deleteAll()` drops it, and it runs again. */
const highscoreMigrations: readonly Migration[] = [
  [
    // A player's best stars per puzzle: the truth the totals are derived from.
    `CREATE TABLE best (
      player_id TEXT NOT NULL,
      slug TEXT NOT NULL,
      stars INTEGER NOT NULL,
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
  /** The player's name on the row; null while anonymous. */
  name: string | null;
  slug: string;
  /** The solution's stars, as `encodeScoreKinds` bits. */
  stars: number;
};

/**
 * Raises the player's best on the puzzle and recomputes their totals from
 * their bests. A max, so redelivery and order change nothing. Pure on `exec`.
 */
export function projectSolve(exec: Exec, row: HighscoreSolve): void {
  const { playerId, name, slug, stars } = row;
  const [current] = exec<{ stars: number }>(
    "SELECT stars FROM best WHERE player_id = ? AND slug = ?",
    playerId,
    slug,
  ).toArray();
  const best = encodeScoreKinds(
    withEarned(decodeScoreKinds(current?.stars ?? 0), decodeScoreKinds(stars)),
  );
  exec(
    `INSERT INTO best (player_id, slug, stars) VALUES (?, ?, ?)
     ON CONFLICT (player_id, slug) DO UPDATE SET stars = excluded.stars`,
    playerId,
    slug,
    best,
  ).toArray();

  const bests = exec<{ slug: string; stars: number }>(
    "SELECT slug, stars FROM best WHERE player_id = ?",
    playerId,
  ).toArray();
  const score = getProgressScore(
    Object.fromEntries(bests.map((b) => [b.slug, decodeScoreKinds(b.stars)])),
  );
  exec(
    `INSERT INTO player (id, name, solve, perfect, first, flash, points)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = COALESCE(player.name, excluded.name),
       solve = excluded.solve,
       perfect = excluded.perfect,
       first = excluded.first,
       flash = excluded.flash,
       points = excluded.points`,
    playerId,
    name,
    score.solve,
    score.perfect,
    score.first,
    score.flash,
    getTotalScore(score),
  ).toArray();
}

/** Names are permanent: puts a name on the player's row only if it has none. */
export function setPlayerName(exec: Exec, playerId: string, name: string) {
  exec(
    `INSERT INTO player (id, name) VALUES (?, ?)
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
     WHERE points > 0 AND (
       points > ?1
       OR (points = ?1 AND first > ?2)
       OR (points = ?1 AND first = ?2 AND perfect > ?3)
       OR (points = ?1 AND first = ?2 AND perfect = ?3 AND id > ?4)
     )`,
    player.points,
    player.first,
    player.perfect,
    player.id,
  ).toArray();

  return { ...toRow(player), rank: ahead.count + 1 };
}
