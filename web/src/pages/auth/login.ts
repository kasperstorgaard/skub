import type { APIRoute } from "astro";

import { pkce } from "@/lib/pkce.ts";
import { getReturnTo } from "@/lib/return-to.ts";
import { setLoginCookie } from "@/server/cookies.ts";
import { readAuth0, readEnv } from "@/server/read-env.ts";

export const GET: APIRoute = async ({ url }) => {
  const config = readAuth0();
  if (!config) return new Response("Auth not configured", { status: 503 });

  // Same-origin only, so the callback cannot be used as an open redirect.
  const returnTo = getReturnTo(url.searchParams.get("return_to"), url.origin);

  // PKCE verifier/challenge + state, checked and cleared in /auth/callback.
  const { verifier, challenge, state } = await pkce();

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

  const { cookieSigningKey, secure } = readEnv();
  const headers = new Headers({ location: authorizeUrl.href });
  await setLoginCookie(
    headers,
    { state, codeVerifier: verifier, returnTo },
    { secret: cookieSigningKey, secure, now: Date.now() },
  );
  return new Response(null, { status: 303, headers });
};
