/**
 * Each player with their sessions. A session whose player has no record still
 * makes one, or its cookie would find no session.
 */
export function toAccounts<
  P extends { id: string },
  S extends { id: string; sub: string; playerId: string },
>(players: P[], sessions: S[]) {
  const byId = new Map(players.map((player) => [player.id, player]));
  const owned = Map.groupBy(sessions, (session) => session.playerId);
  const ids = new Set([...byId.keys(), ...owned.keys()]);

  return Array.from(ids, (id) => ({
    ...(byId.get(id) ?? { id }),
    sessions: (owned.get(id) ?? []).map(({ id: sessionId, sub }) => ({
      id: sessionId,
      sub,
    })),
  }));
}
