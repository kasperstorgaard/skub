import type { APIRoute } from "astro";

import { auth, player } from "@/db/store.ts";
import {
  clearLegacyCookies,
  clearProfileCookie,
  clearProgressCookie,
  clearSeenStats,
  clearSessionCookie,
  getLegacyAuthSessionId,
  getSessionCookie,
} from "@/server/cookies.ts";
import { readEnv } from "@/server/read-env.ts";

/**
 * A full reset: the session is deleted and the device starts over as a new player.
 * POST only, so Astro's origin check covers it.
 */
export const POST: APIRoute = async ({ request }) => {
  const { headers } = request;
  const session = await getSessionCookie(headers, readEnv().cookieSigningKey);
  const authSessionId = getLegacyAuthSessionId(headers);

  // Every session the request was shown ends, whoever's it is.
  if (session) {
    await player(session.playerId).deleteSession(session.sessionId);
  }
  if (authSessionId) {
    const ownerId = await auth().findLegacySession(authSessionId);
    if (ownerId) await player(ownerId).deleteSession(authSessionId);
    await auth().unlinkLegacySession(authSessionId);
  }

  const out = new Headers({ location: "/profile" });
  clearSessionCookie(out);
  clearLegacyCookies(out);
  clearProfileCookie(out);
  clearProgressCookie(out);
  clearSeenStats(out);
  return new Response(null, { status: 303, headers: out });
};
