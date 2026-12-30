const IDLE_MS = 30 * 60 * 1000;
const MAX_MS = 24 * 60 * 60 * 1000;

type CookieSession = {
  sessionId?: string;
  sessionLastActivityTimestamp?: number;
  sessionStartTimestamp?: number;
};

/**
 * The replay session id a server event may carry, or none.
 * Only accepted visitors, and only a live session: active within 30 minutes and started within 24 hours.
 * Differences are absolute, so a browser clock running ahead can't keep a session alive.
 * The older cookie shape has no start time; then only the activity check applies.
 */
export function getLinkedSessionId(
  accepted: boolean,
  session: CookieSession | null,
  now: number,
): string | undefined {
  if (!accepted || !session?.sessionId) return undefined;

  const { sessionLastActivityTimestamp: active, sessionStartTimestamp: start } =
    session;
  if (active === undefined || Math.abs(now - active) > IDLE_MS) {
    return undefined;
  }
  if (start !== undefined && Math.abs(now - start) > MAX_MS) return undefined;

  return session.sessionId;
}
