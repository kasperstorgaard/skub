import { bindings, defineConfig, exports } from "@cloudflare/config";

// Auth0's domain and client ID are public (they're in every login redirect),
// so they live here. Previews and `astro dev` use the dev tenant; any other
// build (deploys, a local `astro build`) uses production.
const auth0 = {
  production: {
    domain: "prod-skub.eu.auth0.com",
    clientId: "vU5yTovTZmy737k2k3aXKoXqpdObgju5",
  },
  dev: {
    domain: "dev-skub.eu.auth0.com",
    clientId: "kLNOwBXZOmoMjsHnNLlzH9kKUfYE8806",
  },
};

export default defineConfig((ctx) => {
  const tenant =
    ctx.isPreview || ctx.mode === "development" ? auth0.dev : auth0.production;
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
        AUTH0_DOMAIN: bindings.text(tenant.domain),
        AUTH0_CLIENT_ID: bindings.text(tenant.clientId),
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
