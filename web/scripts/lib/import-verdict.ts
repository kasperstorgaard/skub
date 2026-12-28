const SHOWN = 3;

/**
 * Whose stars are off. Lower is always off. Higher is, unless the player has a
 * login: only they can have test solves made on the new app.
 */
export function listStarDifferences(
  { lower, higher }: { lower: string[]; higher: string[] },
  logins: { playerId: string }[],
): string[] {
  const testers = new Set(logins.map(({ playerId }) => playerId));
  return [...lower, ...higher.filter((id) => !testers.has(id))];
}

/** A count, with a few player ids to look into, cut short: a whole one logs in. */
export function formatPlayers(ids: string[]): string {
  const players = [...new Set(ids)];
  if (players.length === 0) return "0";
  const shown = players
    .slice(0, SHOWN)
    .map((id) => id.slice(0, 8))
    .join(", ");
  return `${ids.length}; players: ${players.length} (${shown})`;
}

/** The last lines: the verdict, and what was never to be sent. */
export function formatVerdict({
  isOff,
  leftOut,
}: {
  isOff: boolean;
  leftOut: number;
}): string {
  const verdict = isOff ? "Something is off." : "Everything arrived.";
  return `${verdict}\nSolves left out, on puzzles the new app doesn't have: ${leftOut}`;
}
