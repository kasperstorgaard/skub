import type { APIRoute } from "astro";

import { auth, player } from "@/db/store.ts";
import { exchangeCode } from "@/server/auth0.ts";
import {
  clearLoginCookie,
  clearProfileCookie,
  getLoginCookie,
  setSessionCookie,
} from "@/server/cookies.ts";
import { readAuth0, readEnv } from "@/server/read-env.ts";

/** Logs `sub` in from this device and returns its new session. */
async function startSession(
  { sub, email }: { sub: string; email: string },
  devicePlayerId: string,
) {
  // First login claims sub for this device's player; later logins keep the existing one.
  const playerId = await auth().linkSub(sub, devicePlayerId);
  await player(playerId).patchProfile({ email });

  const sessionId = crypto.randomUUID();
  await player(playerId).createSession({ id: sessionId, sub, at: Date.now() });
  return { sessionId, playerId };
}

export const GET: APIRoute = async ({ url, request, locals }) => {
  const config = readAuth0();
  if (!config) return new Response("Auth not configured", { status: 503 });

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return new Response("Missing code or state", { status: 400 });
  }

  // Only the browser that began the login may finish it (login CSRF).
  const { cookieSigningKey, secure } = readEnv();
  const handshake = await getLoginCookie(request.headers, {
    secret: cookieSigningKey,
    state,
    now: Date.now(),
  });
  if (!handshake) {
    // Not cleared: a forged link must not end the login under way.
    return new Response("Invalid or expired state", { status: 401 });
  }
  const { codeVerifier, returnTo } = handshake;
  // From here on the handshake is spent, however the exchange goes.
  const headers = new Headers();
  clearLoginCookie(headers);

  const result = await exchangeCode(config, {
    code,
    redirectUri: new URL("/auth/callback", url.origin).href,
    codeVerifier,
  });
  if ("error" in result) {
    return new Response(result.error, { status: result.status, headers });
  }

  const session = await startSession(result, locals.player.id);
  headers.set("location", returnTo);
  await setSessionCookie(
    headers,
    { ...session, login: true, checkedAt: Date.now() },
    { secret: cookieSigningKey, secure },
  );
  // The profile cookie holds the email; rebuild it from the record.
  clearProfileCookie(headers);
  return new Response(null, { status: 303, headers });
};
