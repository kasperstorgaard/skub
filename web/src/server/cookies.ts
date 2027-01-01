import { deleteCookie, getCookies, setCookie } from "@std/http/cookie";

import {
  encodeStatCounts,
  parseStatCounts,
  type StatCounts,
} from "@/game/stat-counts.ts";
import {
  encodeProfile,
  type Profile,
  signProfile,
  verifyProfile,
} from "@/server/profile-cookie.ts";
import {
  type Keys,
  type ProgressCookie,
  signProgress,
  verifyProgress,
} from "@/server/progress-cookie.ts";
import { signValue, verifyValue } from "@/server/signed-cookie.ts";

export { encodeProfile, signProfile } from "@/server/profile-cookie.ts";
export type { Profile } from "@/server/profile-cookie.ts";
export { signProgress } from "@/server/progress-cookie.ts";
export type { ProgressCookie } from "@/server/progress-cookie.ts";

const DAY = 60 * 60 * 24;
const YEAR = DAY * 365;

// Every cookie the app sets.
const COOKIES = {
  // Signed `{sessionId, playerId, login, checkedAt}`.
  session: { name: "session", maxAge: YEAR, httpOnly: true },
  // The player's record, encoded in profile-cookie.ts.
  profile: { name: "profile", maxAge: YEAR * 5, httpOnly: true },
  // Solves and bests, encoded in progress-cookie.ts.
  progress: { name: "progress", maxAge: YEAR * 5, httpOnly: true },
  // Legacy raw UUIDs, read at the switch (decision 61).
  legacyUserId: { name: "user_id", maxAge: YEAR * 5, httpOnly: true },
  legacyAuthSession: { name: "auth_session", maxAge: YEAR, httpOnly: true },
  // A tracking id or "declined"; the client reads it to hide the banner.
  consent: { name: "tracking_id", maxAge: YEAR, httpOnly: false },
  // The launch banner is closed.
  launchDismissed: {
    name: "launch_dismissed",
    maxAge: DAY * 7,
    httpOnly: true,
  },
  // The puzzle's hint is spent; path-scoped to the puzzle. The offline page reads it.
  hint: { name: "hint_used", maxAge: DAY, httpOnly: false },
  // Signed `{day, slugs}`: the day's puzzles.
  daySet: { name: "day_set", maxAge: DAY, httpOnly: true },
  // The stats Home last showed: "streak.stars.pathfinders".
  seenStats: { name: "seen_stats", maxAge: YEAR, httpOnly: true },
  // Signed login handshake, binding the callback to the browser that began it.
  login: { name: "login", maxAge: 60 * 10, httpOnly: true },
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

function clear(headers: Headers, { name }: Cookie) {
  deleteCookie(headers, name, { path: "/" });
}

export type Handshake = {
  state: string;
  codeVerifier: string;
  returnTo: string;
};

/** This browser's handshake for `state`; `null` if absent, tampered with, expired or another's. */
export async function getLoginCookie(
  headers: Headers,
  { secret, state, now }: { secret: string; state: string; now: number },
): Promise<Handshake | null> {
  const value = read(headers, COOKIES.login);
  if (!value) return null;

  const payload = await verifyValue(value, secret);
  if (!payload) return null;

  const saved = JSON.parse(payload);
  if (saved.state !== state || saved.expiresAt <= now) return null;

  const { codeVerifier, returnTo } = saved;
  return { state, codeVerifier, returnTo };
}

/** Signs and sets the login handshake, good for the cookie's lifetime from `now`. */
export async function setLoginCookie(
  headers: Headers,
  handshake: Handshake,
  { secret, secure, now }: { secret: string; secure: boolean; now: number },
): Promise<void> {
  const expiresAt = now + COOKIES.login.maxAge * 1000;
  const value = await signValue(
    JSON.stringify({ ...handshake, expiresAt }),
    secret,
  );
  write(headers, COOKIES.login, { value, secure });
}

export function clearLoginCookie(headers: Headers): void {
  clear(headers, COOKIES.login);
}

export type Session = {
  sessionId: string;
  playerId: string;
  /** Set on a login, whose session must still be on the player's record. */
  login?: true;
  /** Epoch ms of the last read that found a login's session. */
  checkedAt?: number;
};

/** The verified session, or `null` if absent or tampered with. */
export async function getSessionCookie(
  headers: Headers,
  secret: string,
): Promise<Session | null> {
  const value = read(headers, COOKIES.session);
  if (!value) return null;

  const payload = await verifyValue(value, secret);
  if (!payload) return null;

  const { sessionId, playerId, login, checkedAt } = JSON.parse(payload);
  return { sessionId, playerId, ...(login && { login, checkedAt }) };
}

/** Signs and sets the session cookie. */
export async function setSessionCookie(
  headers: Headers,
  { sessionId, playerId, login, checkedAt }: Session,
  { secret, secure }: { secret: string; secure: boolean },
): Promise<void> {
  const value = await signValue(
    JSON.stringify({ sessionId, playerId, login, checkedAt }),
    secret,
  );
  write(headers, COOKIES.session, { value, secure });
}

export function clearSessionCookie(headers: Headers): void {
  clear(headers, COOKIES.session);
}

/** The verified `profile` cookie, or `null` if absent or tampered with. */
export async function getProfileCookie(
  req: Request,
  secret: string,
): Promise<Profile | null> {
  const value = read(req.headers, COOKIES.profile);
  return value ? verifyProfile(value, secret) : null;
}

/** Sets the `profile` cookie to a value from {@link signProfile}. */
export function setProfileCookie(
  headers: Headers,
  value: string,
  secure: boolean,
): void {
  write(headers, COOKIES.profile, { value, secure });
}

/** Signs and sets the `profile` cookie; one too big to sign leaves it as it was. */
export async function writeProfileCookie(
  headers: Headers,
  profile: Profile,
  { secret, secure }: { secret: string; secure: boolean },
): Promise<void> {
  const signed = await signProfile(encodeProfile(profile), secret);
  if (signed) setProfileCookie(headers, signed, secure);
}

export function clearProfileCookie(headers: Headers): void {
  clear(headers, COOKIES.profile);
}

/** The verified `progress` cookie, or `null` if absent, tampered with or another user's. */
export async function getProgressCookie(
  req: Request,
  userId: string,
  keys: Keys,
): Promise<ProgressCookie | null> {
  const value = read(req.headers, COOKIES.progress);
  return value ? verifyProgress(value, userId, keys) : null;
}

/** Sets the `progress` cookie to a value from {@link signProgress}. */
function setProgressCookie(
  headers: Headers,
  value: string,
  secure: boolean,
): void {
  write(headers, COOKIES.progress, { value, secure });
}

export function clearProgressCookie(headers: Headers): void {
  clear(headers, COOKIES.progress);
}

/** Signs and sets the `progress` cookie; one too big to sign clears it. */
export async function writeProgressCookie(
  headers: Headers,
  progress: ProgressCookie,
  {
    userId,
    secret,
    manifest,
    secure,
  }: Keys & { userId: string; secure: boolean },
): Promise<void> {
  const signed = await signProgress(progress, userId, { secret, manifest });
  if (signed) setProgressCookie(headers, signed, secure);
  else clearProgressCookie(headers);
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

export function isLaunchDismissed(headers: Headers): boolean {
  return read(headers, COOKIES.launchDismissed) === "1";
}

export function setLaunchDismissedCookie(
  headers: Headers,
  secure: boolean,
): void {
  write(headers, COOKIES.launchDismissed, { value: "1", secure });
}

/** The stats Home last showed, if any. */
export function getSeenStats(headers: Headers): StatCounts | undefined {
  return parseStatCounts(read(headers, COOKIES.seenStats) ?? "");
}

export function setSeenStats(
  headers: Headers,
  counts: StatCounts,
  secure: boolean,
): void {
  const value = encodeStatCounts(counts);
  write(headers, COOKIES.seenStats, { value, secure });
}

export function clearSeenStats(headers: Headers): void {
  clear(headers, COOKIES.seenStats);
}

/** Whether the puzzle's hint was spent in the last 24 hours. */
export function isHintUsed(headers: Headers): boolean {
  return read(headers, COOKIES.hint) === "1";
}

/** Marks the hint spent on `slug`, scoped to its path. */
export function setHintCookie(
  headers: Headers,
  { slug, secure }: { slug: string; secure: boolean },
): void {
  write(headers, COOKIES.hint, {
    value: "1",
    secure,
    path: `/puzzles/${slug}`,
  });
}

export type DaySet = { day: number; slugs: string[] };

/** The verified day's set, or `null` if absent or tampered with. */
export async function getDaySetCookie(
  headers: Headers,
  secret: string,
): Promise<DaySet | null> {
  const value = read(headers, COOKIES.daySet);
  if (!value) return null;

  const payload = await verifyValue(value, secret);
  return payload ? JSON.parse(payload) : null;
}

/** Signs and sets the day's set. */
export async function setDaySetCookie(
  headers: Headers,
  daySet: DaySet,
  { secret, secure }: { secret: string; secure: boolean },
): Promise<void> {
  const value = await signValue(JSON.stringify(daySet), secret);
  write(headers, COOKIES.daySet, { value, secure });
}
