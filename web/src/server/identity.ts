import type { Profile, Session } from "@/server/cookies.ts";

export type IdentityInput = {
  /** The verified signed session cookie. */
  session: Session | null;
  /** The verified `profile` cookie. */
  profile: Profile | null;
  /** The raw legacy `auth_session` and `user_id` cookies. */
  authSessionId: string | undefined;
  userId: string | undefined;
};

export type Lookups = {
  /** The player a legacy session id maps to, if the import wrote one. */
  findLegacySession(id: string): Promise<string | undefined>;
  /** Whether the player's own record holds the session. */
  hasSession(playerId: string, sessionId: string): Promise<boolean>;
  newPlayerId(): string;
};

export type Identity = {
  playerId: string;
  source: "session" | "legacy-session" | "legacy-user" | "new";
  /** An `auth_session` that resolved to nobody: clear it. */
  staleAuthSession: boolean;
};

/** Decision 61: session, then `auth_session`, then `user_id`, then a new player. */
export async function resolveIdentity(
  { session, profile, authSessionId, userId }: IdentityInput,
  lookups: Lookups,
): Promise<Identity> {
  // Only a login has a record; an anonymous session stands on its signature.
  if (
    session &&
    (!session.login ||
      (await isLoginLive(session.playerId, session.sessionId, lookups)))
  ) {
    return {
      playerId: session.playerId,
      source: "session",
      staleAuthSession: false,
    };
  }

  let staleAuthSession = false;
  if (authSessionId) {
    // A vouching profile needs no index lookup.
    const vouched = profile?.sessionId === authSessionId ? profile.id : null;
    let playerId: string | undefined;
    if (!vouched) {
      playerId = await findSessionOwner(authSessionId, lookups);
    } else if (await isLoginLive(vouched, authSessionId, lookups)) {
      playerId = vouched;
    }
    if (playerId) {
      return { playerId, source: "legacy-session", staleAuthSession: false };
    }
    staleAuthSession = true;
  }

  if (userId) {
    return { playerId: userId, source: "legacy-user", staleAuthSession };
  }

  return { playerId: lookups.newPlayerId(), source: "new", staleAuthSession };
}

/** Whether logout hasn't ended the login. A failed read keeps it. */
async function isLoginLive(
  playerId: string,
  sessionId: string,
  lookups: Lookups,
): Promise<boolean> {
  try {
    return await lookups.hasSession(playerId, sessionId);
  } catch (error) {
    console.error(error);
    return true;
  }
}

async function findSessionOwner(
  sessionId: string,
  lookups: Lookups,
): Promise<string | undefined> {
  const playerId = await lookups.findLegacySession(sessionId);
  if (!playerId) return undefined;
  return (await lookups.hasSession(playerId, sessionId)) ? playerId : undefined;
}
