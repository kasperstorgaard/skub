// oxlint-disable-next-line skub/use-at-alias -- scripts/ is outside the @/ alias
import { computeUserStats } from "../../src/game/streak.ts";

/** What a visit should show, judged from the cookies the app answers with. */

/** A response, as far as judging it goes. */
export type Answer = { status: number; setCookies: string[] };

/** A cookie's value as set: "" when cleared, unset when left alone. */
export function readCookie(
  setCookies: string[],
  name: string,
): string | undefined {
  const cookie = setCookies.find((item) => item.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1).split(";")[0];
}

/** A signed cookie's payload bytes, not verified: the key stays on the server. */
export function readPayload(
  setCookies: string[],
  name: string,
): Uint8Array | undefined {
  const [body] = readCookie(setCookies, name)?.split(".") ?? [];
  return body
    ? Uint8Array.fromBase64(body, { alphabet: "base64url" })
    : undefined;
}

function readJson(
  setCookies: string[],
  name: string,
): Record<string, unknown> | undefined {
  const payload = readPayload(setCookies, name);
  return payload && JSON.parse(new TextDecoder().decode(payload));
}

/** What is wrong with a visit as `playerId`, or nothing. */
export function judgePlayer(
  { status, setCookies }: Answer,
  playerId: string,
): string | undefined {
  if (status !== 200) return `HTTP ${status}`;
  if (readJson(setCookies, "session")?.playerId !== playerId) {
    return "not recognised";
  }
  return undefined;
}

/**
 * What is wrong with a visit holding only an old session, or nothing. Logged
 * in is what pages render from: the profile's email, on the old session.
 */
export function judgeSession(
  answer: Answer,
  {
    playerId,
    sessionId,
    email,
    name,
    theme,
  }: {
    playerId: string;
    sessionId: string;
    email?: string;
    name?: string;
    theme?: string;
  },
): string | undefined {
  const unknown = judgePlayer(answer, playerId);
  if (unknown) return unknown;

  const { setCookies } = answer;
  if (readCookie(setCookies, "auth_session") !== sessionId) {
    return "old cookie dropped";
  }
  const profile = readJson(setCookies, "profile");
  if (profile?.sessionId !== sessionId) return "session not kept";
  if (email && profile.email !== email) return "shown as logged out";
  return judgeProfile(setCookies, { name, theme });
}

/** What is wrong with the rebuilt `profile` cookie's name and theme, or nothing. */
export function judgeProfile(
  setCookies: string[],
  { name, theme }: { name?: string; theme?: string },
): string | undefined {
  const profile = readJson(setCookies, "profile");
  if (name && profile?.name !== name) return "name lost";
  if (theme && profile?.theme !== theme) return "theme lost";
  return undefined;
}

/**
 * What is wrong with the `progress` cookie's solves against the backup's, or
 * nothing: every solve is there and the streak is the same.
 */
export function judgeStreak(
  solved: Set<string>,
  slugs: string[],
  puzzles: { slug: string; number?: number }[],
): string | undefined {
  if (slugs.some((slug) => !solved.has(slug))) return "solves missing";
  const newestFirst = puzzles.toSorted(
    (a, b) => (b.number ?? 0) - (a.number ?? 0),
  );
  const streakOf = (set: Iterable<string>) =>
    computeUserStats(
      newestFirst,
      Object.fromEntries(Array.from(set, (slug) => [slug, 1])),
    ).currentStreak;
  return streakOf(solved) === streakOf(slugs) ? undefined : "streak differs";
}

/** What is wrong with a visit holding a dead `auth_session`, or nothing. */
export function judgeStale(
  answer: Answer,
  playerId: string,
): string | undefined {
  const unknown = judgePlayer(answer, playerId);
  if (unknown) return unknown;
  if (readCookie(answer.setCookies, "auth_session") !== "") {
    return "stale cookie kept";
  }
  return undefined;
}

const IDENTITY_COOKIES = [
  "session",
  "user_id",
  "auth_session",
  "profile",
  "progress",
];

/** What is wrong with a logout answer, or nothing: a redirect that clears every identity cookie. */
export function judgeLogout({
  status,
  setCookies,
}: Answer): string | undefined {
  if (status !== 303) return `HTTP ${status}`;
  const kept = IDENTITY_COOKIES.filter(
    (name) => readCookie(setCookies, name) !== "",
  );
  return kept.length > 0 ? `not cleared: ${kept.join(", ")}` : undefined;
}

/** What is wrong with a visit that should be a new player, not `oldId`, or nothing. */
export function judgeFresh(
  { status, setCookies }: Answer,
  oldId: string,
): string | undefined {
  if (status !== 200) return `HTTP ${status}`;
  const id = readJson(setCookies, "session")?.playerId;
  return id && id !== oldId ? undefined : "still the old player";
}

export function getMedian(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Up to `count` of the items, spread evenly from first to last. */
export function pickSpread<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  const step = (items.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => items[Math.round(i * step)]);
}
