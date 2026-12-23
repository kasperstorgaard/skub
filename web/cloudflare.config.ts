import { bindings, defineConfig, exports } from "@cloudflare/config";

// Auth0's domain and client ID are plain vars kept in Cloudflare: deploys read
// them from Workers Builds' build variables, previews from the GitHub preview
// environment, `astro dev` from the local env file like a secret.
function buildVar(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set for this build`);
  return bindings.text(value);
}

export default defineConfig((ctx) => {
  const isDev = ctx.mode === "development";
  return {
    worker: {
      name: "skub",
      compatibilityDate: "2026-11-20",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "./src/worker.ts",
      // SQLite-backed objects reached through `exports`, never a named binding (decision 52).
      exports: {
        AuthDO: exports.durableObject({ storage: "sqlite" }),
        FeedbackDO: exports.durableObject({ storage: "sqlite" }),
        HighscoreDO: exports.durableObject({ storage: "sqlite" }),
        PlayerDO: exports.durableObject({ storage: "sqlite" }),
        PuzzleDO: exports.durableObject({ storage: "sqlite" }),
        RegistryDO: exports.durableObject({ storage: "sqlite" }),
      },
      env: {
        // isPreview is true under `cf previews deploy`; see server/env.ts.
        APP_ENV: bindings.text(ctx.isPreview ? "preview" : "production"),
        COOKIE_SIGNING_KEY: bindings.secret(),
        AUTH0_DOMAIN: isDev ? bindings.secret() : buildVar("AUTH0_DOMAIN"),
        AUTH0_CLIENT_ID: isDev
          ? bindings.secret()
          : buildVar("AUTH0_CLIENT_ID"),
        AUTH0_CLIENT_SECRET: bindings.secret(),
        RESEND_API_KEY: bindings.secret(),
        // Previews send to Resend's test inbox instead.
        ...(ctx.isPreview ? {} : { SUBMISSIONS_EMAIL: bindings.secret() }),
        // Previews only: production has no such binding, so the e2e endpoints can't open there.
        ...(ctx.isPreview ? { E2E_SECRET: bindings.secret() } : {}),
      },
    },
  };
});
