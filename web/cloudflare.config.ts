import { defineConfig } from "@cloudflare/config";

export default defineConfig({
  worker: {
    name: "skub",
    compatibilityDate: "2026-11-20",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker.ts",
  },
});
