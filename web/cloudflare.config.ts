import { bindings, defineConfig, exports } from "@cloudflare/config";

export default defineConfig((ctx) => ({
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
      AUTH0_DOMAIN: bindings.secret(),
      AUTH0_CLIENT_ID: bindings.secret(),
      AUTH0_CLIENT_SECRET: bindings.secret(),
      // Production only: previews and dev send no email.
      ...(ctx.isPreview
        ? {}
        : {
            RESEND_API_KEY: bindings.secret(),
            SUBMISSIONS_EMAIL: bindings.secret(),
          }),
      // Previews only: production has no such binding, so the e2e endpoints can't open there.
      ...(ctx.isPreview ? { E2E_SECRET: bindings.secret() } : {}),
    },
  },
}));
