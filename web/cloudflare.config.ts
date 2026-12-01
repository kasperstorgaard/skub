import { bindings, defineConfig } from "@cloudflare/config";

export default defineConfig((ctx) => ({
  worker: {
    name: "skub",
    compatibilityDate: "2026-11-20",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker.ts",
    env: {
      // isPreview is true under `cf previews deploy`; see server/env.ts.
      APP_ENV: bindings.text(ctx.isPreview ? "preview" : "production"),
      COOKIE_SIGNING_KEY: bindings.secret(),
    },
  },
}));
