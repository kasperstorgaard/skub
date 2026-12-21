import type { APIRoute } from "astro";

import { auth, player } from "@/db/store.ts";
import { exchangeCode } from "@/server/auth0.ts";
import { clearProfileCookie, setSessionCookie } from "@/server/cookies.ts";
import { readAuth0, readEnv } from "@/server/read-env.ts";

export const GET: APIRoute = async ({ url, locals }) => {
  const config = readAuth0();
  if (!config) return new Response("Auth not configured", { status: 503 });

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return new Response("Missing code or state", { status: 400 });
  }

  const oauthState = await auth().consumeOAuthState(state, Date.now());
  if (!oauthState) {
    return new Response("Invalid or expired state", { status: 401 });
  }
  const { codeVerifier, returnTo } = oauthState;

  const result = await exchangeCode(config, {
    code,
    redirectUri: new URL("/auth/callback", url.origin).href,
    codeVerifier,
  });
  if ("error" in result) {
    return new Response(result.error, { status: result.status });
  }
  const { sub, email } = result;

  // First login claims sub for this device's player; later logins keep the existing one.
  const playerId = await auth().linkSub(sub, locals.player.id);
  await player(playerId).patchProfile({ email });

  const sessionId = crypto.randomUUID();
  await player(playerId).createSession({ id: sessionId, sub, at: Date.now() });

  const { cookieSigningKey, secure } = readEnv();
  const headers = new Headers({ location: returnTo });
  await setSessionCookie(
    headers,
    { sessionId, playerId },
    { secret: cookieSigningKey, secure },
  );
  // The profile cookie holds the email; rebuild it from the record.
  clearProfileCookie(headers);
  return new Response(null, { status: 303, headers });
};
