// deno-lint-ignore-file skub-imports/use-hash-alias
import { fresh } from "@fresh/plugin-vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

import { puzzleManifest } from "./plugins/puzzle-manifest.ts";
import { sharedChunks } from "./plugins/shared-chunks.ts";
import { themeCss } from "./plugins/theme-css.ts";
import { workerBundle } from "./plugins/worker-bundle.ts";

export default defineConfig({
  server: {
    // Paseo's Cloudflare tunnel, for picking on a phone.
    allowedHosts: [".trycloudflare.com"],
    watch: {
      // The generator writes candidate files here at runtime (POST
      // /api/candidates). Without this, Vite's dev watcher treats each new file
      // as a source change and full-reloads the page — wiping the just-shown
      // candidate back to the empty server state.
      // Atomic writes rename a `*.tmp.*` file away before chokidar can watch
      // it, and the NotFound kills the dev server.
      ignored: ["**/candidates/**", "**/*.tmp.*"],
    },
    // Transform the entries in the background as soon as the server boots,
    // rather than on the first request. Same total work, but it overlaps with
    // the time it takes to actually open the browser.
    warmup: {
      clientFiles: ["./client.ts", "./islands/*.tsx"],
      ssrFiles: ["./routes/**/*.tsx"],
    },
  },
  plugins: [
    workerBundle("solver-worker"),
    puzzleManifest(),
    sharedChunks(),
    themeCss(),
    tailwindcss(),
    fresh(),
  ],
});
