import { getTotalScore, type UserScore } from "@/game/score.ts";

/** A player on a high score, named or not. */
export type HighscoreRow = {
  playerId: string;
  name: string | null;
  userScore: UserScore;
};

/** A row's rank: unknown for the viewer past the top all time. */
export type PlacedRow = HighscoreRow & { rank?: number };

/** The name a row shows; the viewer without one is "You". */
export function getRowName(
  name: string | null | undefined,
  isViewer: boolean,
): string {
  return name || (isViewer ? "You" : "Anonymous");
}

/**
 * The top rows of a full ranking, plus the viewer's row with their real rank
 * when they're past the top.
 */
export function placeWeeklyRows<T extends { playerId: string }>(
  ranking: T[],
  viewerId: string,
  limit: number,
): { rows: T[]; viewer: (T & { rank: number }) | null } {
  const index = ranking.findIndex((row) => row.playerId === viewerId);
  const viewer = index >= limit ? { ...ranking[index], rank: index + 1 } : null;
  return { rows: ranking.slice(0, limit), viewer };
}

/**
 * The viewer's unranked row from their own total: only when they aren't in
 * the top rows and have points.
 */
export function placeAllTimeViewer(
  rows: Pick<HighscoreRow, "playerId">[],
  viewer: HighscoreRow,
): HighscoreRow | null {
  const isListed = rows.some((row) => row.playerId === viewer.playerId);
  return isListed || getTotalScore(viewer.userScore) <= 0 ? null : viewer;
}

const BREAKDOWN = [
  { kind: "solve", label: "Solved" },
  { kind: "perfect", label: "Perfect" },
  { kind: "first", label: "Pioneer" },
] as const;

/** What a score is made of, in order, without the empty kinds; Flash counts as Solved. */
export function getBreakdown(
  userScore: UserScore,
): { label: string; count: number }[] {
  const counts = { ...userScore, solve: userScore.solve + userScore.flash };
  return BREAKDOWN.map(({ kind, label }) => ({
    label,
    count: counts[kind],
  })).filter(({ count }) => count > 0);
}
