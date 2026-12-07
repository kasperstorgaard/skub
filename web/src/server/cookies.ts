import { deleteCookie, getCookies, setCookie } from "@std/http/cookie";

import { signValue, verifyValue } from "#/server/signed-cookie.ts";

export {
  clearProfileCookie,
  encodeProfile,
  getProfileCookie,
  setProfileCookie,
  signProfile,
} from "#/server/profile-cookie.ts";
export type { Profile } from "#/server/profile-cookie.ts";
export {
  clearProgressCookie,
  getProgressCookie,
  setProgressCookie,
  signProgress,
} from "#/server/progress-cookie.ts";
export type { ProgressCookie } from "#/server/progress-cookie.ts";

const DAY = 60 * 60 * 24;
const YEAR = DAY * 365;

// Every cookie the app sets. Progress and profile carry their own in
// progress-cookie.ts and profile-cookie.ts, re-exported above.
const COOKIES = {
  // Signed `{sessionId, playerId}`.
  session: { name: "session", maxAge: YEAR, httpOnly: true },
  // Legacy raw UUIDs, read at the switch (decision 61).
  legacyUserId: { name: "user_id", maxAge: YEAR * 5, httpOnly: true },
  legacyAuthSession: { name: "auth_session", maxAge: YEAR, httpOnly: true },
  // A tracking id or "declined"; the client reads it to hide the banner.
  consent: { name: "tracking_id", maxAge: YEAR, httpOnly: false },
  // The Flash dialog was answered; a week away brings it back.
  flashExplained: { name: "flash_explained", maxAge: DAY * 7, httpOnly: true },
  // Path-scoped to the puzzle.
  hint: { name: "hint_count", maxAge: DAY, httpOnly: true },
} as const;

type Cookie = (typeof COOKIES)[keyof typeof COOKIES];

type WriteOptions = { value: string; secure: boolean; path?: string };

function write(
  headers: Headers,
  { name, maxAge, httpOnly }: Cookie,
  { value, secure, path = "/" }: WriteOptions,
) {
  setCookie(headers, {
    name,
    value,
    path,
    maxAge,
    httpOnly,
    secure,
    sameSite: "Lax",
  });
}

function read(headers: Headers, { name }: Cookie): string | undefined {
  return getCookies(headers)[name];
}

function clear(headers: Headers, { name }: Cookie, path = "/") {
  deleteCookie(headers, name, { path });
}

export type Session = { sessionId: string; playerId: string };

/** The verified session, or `null` if absent or tampered with. */
export async function getSessionCookie(
  headers: Headers,
  secret: string,
): Promise<Session | null> {
  const value = read(headers, COOKIES.session);
  if (!value) return null;

  const payload = await verifyValue(value, secret);
  if (!payload) return null;

  const { sessionId, playerId } = JSON.parse(payload);
  return { sessionId, playerId };
}

/** Signs and sets the session cookie. */
export async function setSessionCookie(
  headers: Headers,
  { sessionId, playerId }: Session,
  { secret, secure }: { secret: string; secure: boolean },
): Promise<void> {
  const value = await signValue(
    JSON.stringify({ sessionId, playerId }),
    secret,
  );
  write(headers, COOKIES.session, { value, secure });
}

export function clearSessionCookie(headers: Headers): void {
  clear(headers, COOKIES.session);
}

/** The Deno app's raw `user_id`: the player id of anonymous players. */
export function getLegacyUserId(headers: Headers): string | undefined {
  return read(headers, COOKIES.legacyUserId);
}

export function setLegacyUserId(
  headers: Headers,
  userId: string,
  secure: boolean,
): void {
  write(headers, COOKIES.legacyUserId, { value: userId, secure });
}

/** The Deno app's raw `auth_session` id. */
export function getLegacyAuthSessionId(headers: Headers): string | undefined {
  return read(headers, COOKIES.legacyAuthSession);
}

export function setLegacyAuthSessionId(
  headers: Headers,
  sessionId: string,
  secure: boolean,
): void {
  write(headers, COOKIES.legacyAuthSession, { value: sessionId, secure });
}

/** Clears a stale `auth_session` alone. */
export function clearLegacyAuthSession(headers: Headers): void {
  clear(headers, COOKIES.legacyAuthSession);
}

/** Clears both legacy identity cookies, as logout does. */
export function clearLegacyCookies(headers: Headers): void {
  clear(headers, COOKIES.legacyUserId);
  clear(headers, COOKIES.legacyAuthSession);
}

/** A fresh tracking id. */
export function generateTrackingId(): string {
  return crypto.randomUUID();
}

/** The consent choice: a tracking id, "declined", or undefined if unanswered. */
export function getConsentCookie(headers: Headers): string | undefined {
  return read(headers, COOKIES.consent);
}

/** Sets the consent choice: a tracking id, or "declined". */
export function setConsentCookie(
  headers: Headers,
  value: string,
  secure: boolean,
): void {
  write(headers, COOKIES.consent, { value, secure });
}

/** Clears the choice, so the banner asks again. */
export function clearConsentCookie(headers: Headers): void {
  clear(headers, COOKIES.consent);
}

/** Hints spent on the puzzle in the last 24 hours, 0 if none. */
export function getHintCount(headers: Headers): number {
  const raw = read(headers, COOKIES.hint);
  return raw ? parseInt(raw, 10) : 0;
}

/** Records the hints spent on `slug`, scoped to its path. */
export function setHintCookie(
  headers: Headers,
  { slug, count, secure }: { slug: string; count: number; secure: boolean },
): void {
  write(headers, COOKIES.hint, {
    value: String(count),
    secure,
    path: `/puzzles/${slug}`,
  });
}

/** Whether the Flash dialog has been answered, either way. */
export function isFlashExplained(headers: Headers): boolean {
  return read(headers, COOKIES.flashExplained) === "1";
}

/** Marks Flash as explained on every puzzle. */
export function setFlashExplained(headers: Headers, secure: boolean): void {
  write(headers, COOKIES.flashExplained, { value: "1", secure });
}
