import { createRemoteJWKSet, jwtVerify } from "jose";

export type Auth0Config = {
  domain: string;
  clientId: string;
  clientSecret: string;
};

let keys: { domain: string; set: ReturnType<typeof createRemoteJWKSet> };

/** One remote key set per isolate; jose caches the keys in it. */
function getKeys(issuer: URL) {
  if (keys?.domain !== issuer.host) {
    keys = {
      domain: issuer.host,
      set: createRemoteJWKSet(new URL("/.well-known/jwks.json", issuer)),
    };
  }
  return keys.set;
}

export type Identity = { sub: string; email: string };

/** Trades the code for an ID token and verifies it; Auth0's tokens are otherwise discarded. */
export async function exchangeCode(
  config: Auth0Config,
  input: { code: string; redirectUri: string; codeVerifier: string },
): Promise<Identity | { error: string; status: number }> {
  const issuer = new URL(`https://${config.domain}`);
  const tokenRes = await fetch(new URL("/oauth/token", issuer), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code: input.code,
      redirect_uri: input.redirectUri,
      code_verifier: input.codeVerifier,
    }),
  });
  if (!tokenRes.ok) return { error: "Token exchange failed", status: 502 };

  const { id_token: idToken } = (await tokenRes.json()) as {
    id_token: string;
  };
  try {
    const { payload } = await jwtVerify(idToken, getKeys(issuer), {
      issuer: issuer.href,
      audience: config.clientId,
    });
    const { sub } = payload;
    const email = payload.email as string | undefined;
    if (!sub || !email) {
      return { error: "Missing claims in ID token", status: 401 };
    }
    return { sub, email };
  } catch {
    return { error: "ID token validation failed", status: 401 };
  }
}
