import type { APIRoute } from "astro";

import { auth, player } from "@/db/store.ts";
import {
  clearLegacyCookies,
  clearProfileCookie,
  clearProgressCookie,
  clearSessionCookie,
  getLegacyAuthSessionId,
  getSessionCookie,
} from "@/server/cookies.ts";
import { readEnv } from "@/server/read-env.ts";

/** A full reset: the session is deleted and the device starts over as a new player. */
export const GET: APIRoute = async ({ request, locals }) => {
  const { headers } = request;
  const { id } = locals.player;
  const session = await getSessionCookie(headers, readEnv().cookieSigningKey);
  const authSessionId = getLegacyAuthSessionId(headers);

  if (session) await player(id).deleteSession(session.sessionId);
  if (authSessionId) {
    await player(id).deleteSession(authSessionId);
    await auth().unlinkLegacySession(authSessionId);
  }

  const out = new Headers({ location: "/profile" });
  clearSessionCookie(out);
  clearLegacyCookies(out);
  clearProfileCookie(out);
  clearProgressCookie(out);
  return new Response(null, { status: 303, headers: out });
};
