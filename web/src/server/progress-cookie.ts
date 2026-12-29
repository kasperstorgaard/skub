import type { PlayerProgress } from "@/game/progress.ts";
import { decodeProgress, encodeProgress } from "@/game/progress.ts";
import type { PuzzleManifestEntry } from "@/game/types.ts";
import { deflate, inflate } from "@/lib/deflate.ts";
import { signBytes, verifyBytes } from "@/server/signed-cookie.ts";

// Bumping it makes every device rebuild its progress from the store once.
// 2: solution score beside best moves.
// 3: best moves and stars per level.
// 4: a best for each level.
// 5: the result is the solve with the most stars.
// 6: the result keeps the pioneer of any solve.
const PROGRESS_VERSION = 6;
// Leave headroom under the 4 KB cookie cap; bigger progress gets no cookie.
const PROGRESS_MAX_LENGTH = 3800;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

type Entry = Pick<PuzzleManifestEntry, "slug" | "number">;

export type Keys = { secret: string; manifest: Entry[] };

export type ProgressCookie = PlayerProgress;

/** The progress in a `progress` cookie value, or `null` if tampered with or another user's. */
export async function verifyProgress(
  value: string,
  userId: string,
  { secret, manifest }: Keys,
): Promise<ProgressCookie | null> {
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
  progress: ProgressCookie,
  userId: string,
  { secret, manifest }: Keys,
): Promise<string | null> {
  const id = encoder.encode(userId);
  const body = await deflate(encodeProgress(progress, manifest));
  const payload = new Uint8Array([PROGRESS_VERSION, id.length, ...id, ...body]);

  const value = await signBytes(payload, secret);
  return value.length > PROGRESS_MAX_LENGTH ? null : value;
}
