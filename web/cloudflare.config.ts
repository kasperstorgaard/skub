import { bindings, defineConfig, exports } from "@cloudflare/config";

export default defineConfig((ctx) => ({
  worker: {
    name: "skub",
    compatibilityDate: "2026-11-20",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker.ts",
    // SQLite-backed objects reached through `exports`, never a named binding (decision 52).
    exports: {
      FeedbackDO: exports.durableObject({ storage: "sqlite" }),
      HighscoreDO: exports.durableObject({ storage: "sqlite" }),
      LegacySessionDO: exports.durableObject({ storage: "sqlite" }),
      PlayerDO: exports.durableObject({ storage: "sqlite" }),
      PuzzleDO: exports.durableObject({ storage: "sqlite" }),
      RegistryDO: exports.durableObject({ storage: "sqlite" }),
      SubDO: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      // isPreview is true under `cf previews deploy`; see server/env.ts.
      APP_ENV: bindings.text(ctx.isPreview ? "preview" : "production"),
      COOKIE_SIGNING_KEY: bindings.secret(),
    },
  },
}));
