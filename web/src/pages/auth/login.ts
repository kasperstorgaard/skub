import type { APIRoute } from "astro";

import { auth } from "@/db/store.ts";
import { pkce } from "@/lib/pkce.ts";
import { getReturnTo } from "@/lib/return-to.ts";
import { readAuth0 } from "@/server/read-env.ts";

/** A handshake older than this is refused at the callback. */
const STATE_TTL_MS = 10 * 60 * 1000;

export const GET: APIRoute = async ({ url }) => {
  const config = readAuth0();
  if (!config) return new Response("Auth not configured", { status: 503 });

  // Same-origin only, so the callback cannot be used as an open redirect.
  const returnTo = getReturnTo(url.searchParams.get("return_to"), url.origin);

  // PKCE verifier/challenge + one-time state, consumed in /auth/callback.
  const { verifier, challenge, state } = await pkce();
  await auth().saveOAuthState({
    state,
    codeVerifier: verifier,
    returnTo,
    expiresAt: Date.now() + STATE_TTL_MS,
  });

  const authorizeUrl = new URL("/authorize", `https://${config.domain}`);
  authorizeUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: new URL("/auth/callback", url.origin).href,
    scope: "openid email",
    connection: "email", // configured as passwordless in auth0
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();

  return new Response(null, {
    status: 303,
    headers: { location: authorizeUrl.href },
  });
};
