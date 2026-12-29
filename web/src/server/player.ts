import type { Level } from "@/game/levels.ts";
import { parsePuzzle } from "@/game/parser.ts";
import type { ProgressCookie, Profile } from "@/server/cookies.ts";
import type { Identity } from "@/server/identity.ts";

/** What every page may read from `Astro.locals`. */
export type Player = {
  id: string;
  profile: Profile;
  progress: ProgressCookie;
};

type PlayerRecord = {
  name: string | null;
  theme: string;
  email: string | null;
  level: Level | null;
  tutorialDone: boolean;
};

export const emptyProgress: ProgressCookie = {
  progress: {},
  score: {},
  levels: {},
  bests: {},
  rated: [],
};

const RESYNC_AFTER_MS = 30 * 60 * 1000;

/**
 * Whether a logged-in device's cookies are old enough to rebuild, so changes
 * made on another device reach it. A login is what gives a profile its email.
 */
export function isResyncDue<T extends Pick<Profile, "email" | "syncedAt">>(
  profile: T | null,
  now: number,
): boolean {
  if (!profile?.email) return false;
  return now - (profile.syncedAt ?? 0) > RESYNC_AFTER_MS;
}

/** The profile cookie's payload: from the record, or bare when there is none yet. */
export function buildProfile(
  playerId: string,
  record: PlayerRecord | null,
  { sessionId, now }: { sessionId?: string; now: number },
): Profile {
  if (!record) return { id: playerId, sessionId };
  return {
    id: playerId,
    sessionId,
    syncedAt: now,
    theme: record.theme,
    name: record.name ?? undefined,
    email: record.email ?? undefined,
    level: record.level ?? undefined,
    tutorialDone: record.tutorialDone,
  };
}

/** Whether the cookie is the player's own; anyone else's is rebuilt. */
export function isProfileFor(
  profile: Profile | null,
  playerId: string,
): profile is Profile {
  return profile?.id === playerId;
}

/** Saves the editor's posted draft, however unfinished. */
export async function saveDraft(
  request: Pick<Request, "formData">,
  store: { patchProfile(patch: { draft: string }): Promise<unknown> },
): Promise<void> {
  const markdown = String((await request.formData()).get("markdown"));
  parsePuzzle(markdown, { validate: false });
  await store.patchProfile({ draft: markdown });
}

/** The profile after an update; the same object when there is nothing to set. */
export function withProfileUpdate(
  profile: Profile,
  update: {
    name?: string;
    theme?: string;
    level?: Level;
    tutorialDone?: boolean;
  },
): Profile {
  const { name, theme, level, tutorialDone } = update;
  if (!name && !theme && !level && tutorialDone === undefined) {
    return profile;
  }
  return {
    ...profile,
    ...(name && { name }),
    ...(theme && { theme }),
    ...(level && { level }),
    ...(tutorialDone !== undefined && { tutorialDone }),
  };
}

export type LegacyWrites = { authSessionId?: string; userId?: string };

/**
 * The legacy cookies to refresh, only for players who arrived with them
 * (decision 61). Once the signed session is issued they stop.
 */
export function legacyWrites(
  { source }: Pick<Identity, "source">,
  playerId: string,
  arrived: { authSessionId?: string; userId?: string },
): LegacyWrites {
  if (source === "legacy-user") return { userId: playerId };
  if (source === "legacy-session") {
    return { authSessionId: arrived.authSessionId, userId: arrived.userId };
  }
  return {};
}
