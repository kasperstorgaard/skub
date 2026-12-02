export type AppEnvironment = "development" | "preview" | "production";

export type ServerEnv = {
  appEnvironment: AppEnvironment;
  cookieSigningKey: string;
  /** Only previews have one; production ignores it even when set. */
  e2eSecret: string | undefined;
  /** Cookies are Secure everywhere but development. */
  secure: boolean;
};

const DEV_COOKIE_SIGNING_KEY = "skub-dev-cookie-signing-key";

/**
 * Resolves the typed env from raw inputs.
 * @param raw.isDev - Vite's build-time `import.meta.env.DEV`
 * @param raw.appEnv - the `APP_ENV` Worker var
 * @param raw.cookieSigningKey - the `COOKIE_SIGNING_KEY` Worker secret
 * @param raw.e2eSecret - the `E2E_SECRET` Worker secret, uploaded to previews only
 * @throws outside development when the secret is missing; it never falls back to the dev key
 */
export function resolveEnv(raw: {
  isDev: boolean;
  appEnv?: string;
  cookieSigningKey?: string;
  e2eSecret?: string;
}): ServerEnv {
  if (raw.isDev) {
    return {
      appEnvironment: "development",
      cookieSigningKey: raw.cookieSigningKey || DEV_COOKIE_SIGNING_KEY,
      e2eSecret: raw.e2eSecret,
      secure: false,
    };
  }

  if (raw.appEnv !== "preview" && raw.appEnv !== "production") {
    throw new Error(
      `APP_ENV must be "preview" or "production", got ${raw.appEnv}`,
    );
  }
  if (!raw.cookieSigningKey) throw new Error("COOKIE_SIGNING_KEY is not set");

  return {
    appEnvironment: raw.appEnv,
    cookieSigningKey: raw.cookieSigningKey,
    e2eSecret: raw.appEnv === "preview" ? raw.e2eSecret : undefined,
    secure: true,
  };
}
