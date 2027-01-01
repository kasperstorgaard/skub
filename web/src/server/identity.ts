import type { Profile, Session } from "@/server/cookies.ts";
import { RESYNC_AFTER_MS } from "@/server/player.ts";

export type IdentityInput = {
  /** The verified signed session cookie. */
  session: Session | null;
  /** The verified `profile` cookie. */
  profile: Profile | null;
  /** The raw legacy `auth_session` and `user_id` cookies. */
  authSessionId: string | undefined;
  userId: string | undefined;
  /** Epoch ms. */
  now: number;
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
  /** Set when a read just confirmed the login, for the session cookie. */
  verifiedAt?: number;
};

/** Decision 61: session, then `auth_session`, then `user_id`, then a new player. */
export async function resolveIdentity(
  { session, profile, authSessionId, userId, now }: IdentityInput,
  lookups: Lookups,
): Promise<Identity> {
  if (session) {
    const { playerId, sessionId, login, checkedAt = 0 } = session;
    const kept = {
      playerId,
      source: "session" as const,
      staleAuthSession: false,
    };
    // Only a login has a record, and a recent check of it still stands.
    if (!login || now - checkedAt < RESYNC_AFTER_MS) return kept;

    const isLive = await readLogin(playerId, sessionId, lookups);
    if (isLive) return { ...kept, verifiedAt: now };
    if (isLive === undefined) return kept;
  }

  let staleAuthSession = false;
  if (authSessionId) {
    // A vouching profile needs no index lookup.
    const vouched = profile?.sessionId === authSessionId ? profile.id : null;
    const playerId =
      vouched ?? (await lookups.findLegacySession(authSessionId));
    if (playerId) {
      const isLive = await readLogin(playerId, authSessionId, lookups);
      if (isLive !== false) {
        return {
          playerId,
          source: "legacy-session",
          staleAuthSession: false,
          ...(isLive && { verifiedAt: now }),
        };
      }
    }
    staleAuthSession = true;
  }

  if (userId) {
    return { playerId: userId, source: "legacy-user", staleAuthSession };
  }

  return { playerId: lookups.newPlayerId(), source: "new", staleAuthSession };
}

/**
 * Whether logout hasn't ended the login; `undefined` if the read failed, which
 * callers let pass.
 */
async function readLogin(
  playerId: string,
  sessionId: string,
  lookups: Lookups,
): Promise<boolean | undefined> {
  try {
    return await lookups.hasSession(playerId, sessionId);
  } catch (error) {
    console.error(error);
    return undefined;
  }
}
