import type { APIRoute } from "astro";

import { auth, player } from "@/db/store.ts";
import { encodeProfile, signProfile, signProgress } from "@/server/cookies.ts";
import { isE2eAuthorized } from "@/server/e2e-auth.ts";
import { buildProfile, emptyProgress } from "@/server/player.ts";
import { getPuzzleManifest } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";

/**
 * Seeds a login for a player, as the import leaves a Deno session: the
 * player's session and the legacy-session index entry. Returns `{ sessionId }`
 * for the browser's `auth_session` cookie. With `syncedAt`, also the `profile`
 * and `progress` cookies of a device that last synced then, with no solves.
 */
export const POST: APIRoute = async ({ request }) => {
  const { e2eSecret, cookieSigningKey: secret } = readEnv();
  if (!isE2eAuthorized(e2eSecret, request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const { playerId, syncedAt }: { playerId: string; syncedAt?: number } =
    await request.json();
  const sessionId = crypto.randomUUID();
  await player(playerId).createSession({
    id: sessionId,
    sub: `e2e|${playerId}`,
    at: Date.now(),
  });
  await auth().linkLegacySession(sessionId, playerId);

  if (syncedAt === undefined) return Response.json({ sessionId });

  const record = await player(playerId).getProfile();
  const profile = buildProfile(playerId, record, { sessionId, now: syncedAt });
  const manifest = await getPuzzleManifest();
  return Response.json({
    sessionId,
    profile: await signProfile(encodeProfile(profile), secret),
    progress: await signProgress(emptyProgress, playerId, { secret, manifest }),
  });
};
