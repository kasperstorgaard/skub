import type { Level } from "@/game/levels.ts";
import { signValue, verifyValue } from "@/server/signed-cookie.ts";

// Leave headroom under the 4 KB cookie cap; a bigger profile gets no cookie.
const PROFILE_MAX_LENGTH = 3800;

type User = {
  id: string;
  theme?: string;
  email?: string;
  name?: string;
  /** The level last picked; absent until one is. */
  level?: Level;
  /** Absent until the tutorial is finished. */
  tutorialDone?: boolean;
};

/** The user record as carried by the `profile` cookie, bound to its user id. */
export type Profile = User & {
  sessionId?: string;
  // Epoch ms of the last store read, so logged-in devices know when to resync
  syncedAt?: number;
};

/** The profile in a `profile` cookie value, or `null` if tampered with. */
export async function verifyProfile(
  value: string,
  secret: string,
): Promise<Profile | null> {
  const payload = await verifyValue(value, secret);
  if (!payload) return null;

  try {
    const { v, ...profile } = JSON.parse(payload);
    return v === 1 ? profile : null;
  } catch {
    return null;
  }
}

/** JSON payload for `profile`, keys in a fixed order so equal profiles compare equal. */
export function encodeProfile(profile: Profile): string {
  const { id, sessionId, syncedAt, theme, name, email } = profile;
  const { level, tutorialDone } = profile;
  return JSON.stringify({
    v: 1,
    id,
    sessionId,
    syncedAt,
    theme,
    name,
    email,
    level,
    tutorialDone,
  });
}

/** Signs an {@link encodeProfile} payload, or `null` if it won't fit in a cookie. */
export async function signProfile(
  payload: string,
  secret: string,
): Promise<string | null> {
  const value = await signValue(payload, secret);
  return value.length > PROFILE_MAX_LENGTH ? null : value;
}
