import type { APIRoute } from "astro";

import { auth, player } from "@/db/store.ts";
import { isE2eAuthorized } from "@/server/e2e-auth.ts";
import { readEnv } from "@/server/read-env.ts";

/**
 * Seeds a login for a player, as the import leaves a Deno session: the
 * player's session and the legacy-session index entry. Returns `{ sessionId }`
 * for the browser's `auth_session` cookie.
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isE2eAuthorized(readEnv().e2eSecret, request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const { playerId }: { playerId: string } = await request.json();
  const sessionId = crypto.randomUUID();
  await player(playerId).createSession({
    id: sessionId,
    sub: `e2e|${playerId}`,
    at: Date.now(),
  });
  await auth().linkLegacySession(sessionId, playerId);

  return Response.json({ sessionId });
};
