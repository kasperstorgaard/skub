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

/** A count, with a few player ids to look into. */
export function formatPlayers(ids: string[]): string {
  const players = [...new Set(ids)];
  if (players.length === 0) return "0";
  const shown = players.slice(0, SHOWN).join(", ");
  return `${ids.length}; players: ${players.length} (${shown})`;
}

/** The last lines: "everything" only when nothing is left to send. */
export function formatVerdict({
  isOff,
  unsent,
  leftOut,
}: {
  isOff: boolean;
  unsent: number;
  leftOut: number;
}): string {
  const arrived =
    unsent > 0
      ? `What was sent arrived. Not sent yet: ${unsent} ratings and messages.`
      : "Everything arrived.";
  const verdict = isOff ? "Something is off." : arrived;
  return `${verdict}\nSolves left out, on puzzles the new app doesn't have: ${leftOut}`;
}
