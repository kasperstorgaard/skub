import { env } from "cloudflare:workers";

import { resolveAppEnvironment, resolveEnv } from "@/server/env.ts";

/** The one place the server reads the Worker env and Vite's dev flag. */
export function readEnv() {
  return resolveEnv({
    isDev: import.meta.env.DEV,
    appEnv: env.APP_ENV,
    cookieSigningKey: env.COOKIE_SIGNING_KEY,
    e2eSecret: env.E2E_SECRET,
    importSecret: env.IMPORT_SECRET,
    posthogApiKey: env.POSTHOG_API_KEY,
    pioneerPathLimit: env.PIONEER_PATH_LIMIT,
  });
}

/** The app environment alone: safe at module load, where secrets aren't bound. */
export function readAppEnvironment() {
  return resolveAppEnvironment({
    isDev: import.meta.env.DEV,
    appEnv: env.APP_ENV,
  });
}

/** The Auth0 application, or null when any setting is missing (login answers 503). */
export function readAuth0() {
  const { AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET } = env;
  if (!AUTH0_DOMAIN || !AUTH0_CLIENT_ID || !AUTH0_CLIENT_SECRET) return null;
  return {
    domain: AUTH0_DOMAIN,
    clientId: AUTH0_CLIENT_ID,
    clientSecret: AUTH0_CLIENT_SECRET,
  };
}
