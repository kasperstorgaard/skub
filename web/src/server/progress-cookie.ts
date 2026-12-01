import { deleteCookie, getCookies, setCookie } from "@std/http/cookie";

import type { Progress } from "#/game/progress.ts";
import { decodeProgress, encodeProgress } from "#/game/progress.ts";
import type { ScoreProgress } from "#/game/score.ts";
import type { PuzzleManifestEntry } from "#/game/types.ts";
import { deflate, inflate } from "#/lib/deflate.ts";
import { signBytes, verifyBytes } from "#/server/signed-cookie.ts";

const PROGRESS_KEY = "progress";
// Bumping it makes every device rebuild its progress from KV once.
// 2: solution score beside best moves.
const PROGRESS_VERSION = 2;
// 5 years in seconds, same as user_id
const PROGRESS_DURATION = 60 * 60 * 24 * 365 * 5;
// Leave headroom under the 4 KB cookie cap; bigger progress stays in KV only.
const PROGRESS_MAX_LENGTH = 3800;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

type Entry = Pick<PuzzleManifestEntry, "slug" | "number">;

type Keys = { secret: string; manifest: Entry[] };

export type ProgressCookie = {
  progress: Progress;
  score: ScoreProgress;
  rated: string[];
};

/** The verified `progress` cookie, or `null` if absent, tampered with or another user's. */
export async function getProgressCookie(
  req: Request,
  userId: string,
  { secret, manifest }: Keys,
): Promise<ProgressCookie | null> {
  const value = getCookies(req.headers)[PROGRESS_KEY];
  if (!value) return null;

  const payload = await verifyBytes(value, secret);
  if (!payload || payload[0] !== PROGRESS_VERSION) return null;

  const idEnd = 2 + payload[1];
  const id = decoder.decode(payload.subarray(2, idEnd));
  if (id !== userId) return null;

  try {
    const bytes = await inflate(payload.subarray(idEnd));
    return decodeProgress(bytes, manifest);
  } catch {
    return null;
  }
}

/** Signs progress bound to its user, or `null` if it won't fit in a cookie. */
export async function signProgress(
  { progress, score, rated }: ProgressCookie,
  userId: string,
  { secret, manifest }: Keys,
): Promise<string | null> {
  const id = encoder.encode(userId);
  const body = await deflate(
    encodeProgress(progress, manifest, { score, rated }),
  );
  const payload = new Uint8Array([PROGRESS_VERSION, id.length, ...id, ...body]);

  const value = await signBytes(payload, secret);
  return value.length > PROGRESS_MAX_LENGTH ? null : value;
}

/** Sets the `progress` cookie to a value from {@link signProgress}. */
export function setProgressCookie(
  headers: Headers,
  value: string,
  secure: boolean,
): void {
  setCookie(headers, {
    name: PROGRESS_KEY,
    value,
    httpOnly: true,
    path: "/",
    secure,
    maxAge: PROGRESS_DURATION,
    sameSite: "Lax",
  });
}

export function clearProgressCookie(headers: Headers): void {
  deleteCookie(headers, PROGRESS_KEY, { path: "/" });
}
