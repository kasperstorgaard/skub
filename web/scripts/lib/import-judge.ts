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
  }: { playerId: string; sessionId: string; email?: string },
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
  return undefined;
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
