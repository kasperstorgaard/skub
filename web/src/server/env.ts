export type AppEnvironment = "development" | "preview" | "production";

export type ServerEnv = {
  appEnvironment: AppEnvironment;
  cookieSigningKey: string;
  /** Set only outside production: the secret the e2e seeding endpoints need. */
  e2eSecret: string | undefined;
  /** Set only while the old app's players are imported. */
  importSecret: string | undefined;
  /** Set only in production, and only once the variable is: unset, analytics is a no-op. */
  posthogApiKey: string | undefined;
  /** How many players claim a path: the build variable when a positive integer, else 1. */
  pioneerPathLimit: number;
  /** Cookies are Secure everywhere but development. */
  secure: boolean;
};

const DEV_COOKIE_SIGNING_KEY = "skub-dev-cookie-signing-key";

/**
 * Resolves the app environment alone, for code that runs at module load, where
 * Worker secrets aren't bound yet (upload validation).
 * @param raw.isDev - Vite's build-time `import.meta.env.DEV`
 * @param raw.appEnv - the `APP_ENV` Worker var
 * @throws outside development when `APP_ENV` is neither "preview" nor "production"
 */
export function resolveAppEnvironment(raw: {
  isDev: boolean;
  appEnv?: string;
}): AppEnvironment {
  if (raw.isDev) return "development";
  if (raw.appEnv !== "preview" && raw.appEnv !== "production") {
    throw new Error(
      `APP_ENV must be "preview" or "production", got ${raw.appEnv}`,
    );
  }
  return raw.appEnv;
}

/**
 * Resolves the typed env from raw inputs.
 * @param raw.isDev - Vite's build-time `import.meta.env.DEV`
 * @param raw.appEnv - the `APP_ENV` Worker var
 * @param raw.cookieSigningKey - the `COOKIE_SIGNING_KEY` Worker secret
 * @param raw.e2eSecret - the `E2E_SECRET` Worker secret; dropped in production
 * @param raw.importSecret - the `IMPORT_SECRET` Worker secret, usually unset
 * @param raw.posthogApiKey - the `POSTHOG_API_KEY` build variable; dropped outside production
 * @param raw.pioneerPathLimit - the `PIONEER_PATH_LIMIT` build variable; production only
 * @throws outside development when the secret is missing; it never falls back to the dev key
 */
export function resolveEnv(raw: {
  isDev: boolean;
  appEnv?: string;
  cookieSigningKey?: string;
  e2eSecret?: string;
  importSecret?: string;
  posthogApiKey?: string;
  pioneerPathLimit?: string;
}): ServerEnv {
  const appEnvironment = resolveAppEnvironment(raw);

  if (appEnvironment === "development") {
    return {
      appEnvironment,
      cookieSigningKey: raw.cookieSigningKey || DEV_COOKIE_SIGNING_KEY,
      e2eSecret: raw.e2eSecret || undefined,
      importSecret: raw.importSecret || undefined,
      posthogApiKey: undefined,
      pioneerPathLimit: 1,
      secure: false,
    };
  }

  if (!raw.cookieSigningKey) throw new Error("COOKIE_SIGNING_KEY is not set");

  return {
    appEnvironment,
    cookieSigningKey: raw.cookieSigningKey,
    e2eSecret:
      appEnvironment === "preview" ? raw.e2eSecret || undefined : undefined,
    importSecret: raw.importSecret || undefined,
    posthogApiKey:
      appEnvironment === "production"
        ? raw.posthogApiKey || undefined
        : undefined,
    pioneerPathLimit:
      appEnvironment === "production"
        ? parsePathLimit(raw.pioneerPathLimit)
        : 1,
    secure: true,
  };
}

/** A positive whole number; anything else is the default, one. */
function parsePathLimit(value: string | undefined): number {
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 1 ? limit : 1;
}
