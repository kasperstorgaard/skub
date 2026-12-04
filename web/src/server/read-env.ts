import { env } from "cloudflare:workers";

import { resolveEnv } from "#/server/env.ts";

/** The one place the server reads the Worker env and Vite's dev flag. */
export function readEnv() {
  return resolveEnv({
    isDev: import.meta.env.DEV,
    appEnv: env.APP_ENV,
    cookieSigningKey: env.COOKIE_SIGNING_KEY,
    e2eSecret: env.E2E_SECRET,
  });
}
