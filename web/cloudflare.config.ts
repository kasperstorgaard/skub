import { bindings, defineConfig, exports, triggers } from "@cloudflare/config";

// Plain vars (Auth0's domain and client ID, the submissions inbox) live in Workers Builds
// build variables (decision 69), read here at build time. Unset (the CI build
// check, `astro dev`), they're declared like a secret and come from the local
// env file.
function buildVar(name: string) {
  const value = process.env[name];
  return value ? bindings.text(value) : bindings.secret();
}

export default defineConfig((ctx) => {
  return {
    worker: {
      name: "skub",
      compatibilityDate: "2026-11-20",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "./src/worker.ts",
      // Cloudflare's built-in tracing (dashboard, 7-day retention); default sampling.
      observability: { traces: { enabled: true } },
      // SQLite-backed objects reached through `exports`, never a named binding (decision 52).
      exports: {
        AuthDO: exports.durableObject({ storage: "sqlite" }),
        FeedbackDO: exports.durableObject({ storage: "sqlite" }),
        HighscoreDO: exports.durableObject({ storage: "sqlite" }),
        PlayerDO: exports.durableObject({ storage: "sqlite" }),
        PuzzleDO: exports.durableObject({ storage: "sqlite" }),
        RegistryDO: exports.durableObject({ storage: "sqlite" }),
      },
      // Production only. 21:00 UTC, three hours before the next day's puzzle is released.
      triggers: ctx.isPreview
        ? []
        : [triggers.scheduled({ schedule: "0 21 * * *" })],
      env: {
        // isPreview is true under `cf previews deploy`; see server/env.ts.
        APP_ENV: bindings.text(ctx.isPreview ? "preview" : "production"),
        COOKIE_SIGNING_KEY: bindings.secret(),
        AUTH0_DOMAIN: buildVar("AUTH0_DOMAIN"),
        AUTH0_CLIENT_ID: buildVar("AUTH0_CLIENT_ID"),
        AUTH0_CLIENT_SECRET: bindings.secret(),
        // Production only: previews and dev send no email.
        ...(ctx.isPreview
          ? {}
          : {
              RESEND_API_KEY: bindings.secret(),
              SUBMISSIONS_EMAIL: buildVar("SUBMISSIONS_EMAIL"),
            }),
        // Optional, in previews too (filtered by `environment` in PostHog): unset, no binding, and analytics is a no-op.
        ...(process.env.POSTHOG_API_KEY
          ? { POSTHOG_API_KEY: bindings.text(process.env.POSTHOG_API_KEY) }
          : {}),
        // Optional, production only: unset, no binding, and one player claims a path.
        ...(!ctx.isPreview && process.env.PIONEER_PATH_LIMIT
          ? {
              PIONEER_PATH_LIMIT: bindings.text(process.env.PIONEER_PATH_LIMIT),
            }
          : {}),
        // Previews only: production has no such binding, so the e2e endpoints can't open there.
        ...(ctx.isPreview ? { E2E_SECRET: bindings.secret() } : {}),
      },
    },
  };
});
