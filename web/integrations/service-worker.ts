import type { AstroIntegration } from "astro";
import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";

/**
 * Makes the build's version, defined as BUILD_VERSION, and builds src/sw.ts to
 * /sw.js, after the client assets, with the list of them and the version inlined.
 */
export function serviceWorker(): AstroIntegration {
  const version = randomUUID();
  let srcDir = "";

  return {
    name: "skub-service-worker",
    hooks: {
      "astro:config:setup": ({ updateConfig }) => {
        const define = { BUILD_VERSION: JSON.stringify(version) };
        updateConfig({ vite: { define } });
      },
      "astro:config:done": ({ config }) => {
        srcDir = fileURLToPath(config.srcDir);
      },
      "astro:build:done": async ({ dir }) => {
        const files = await readdir(new URL("_astro/", dir));
        const manifest = {
          version,
          assets: files.toSorted().map((file) => `/_astro/${file}`),
        };

        await build({
          configFile: false,
          logLevel: "warn",
          publicDir: false,
          define: { SW_MANIFEST: JSON.stringify(manifest) },
          resolve: { alias: { "@": srcDir } },
          build: {
            outDir: fileURLToPath(dir),
            emptyOutDir: false,
            rolldownOptions: {
              input: `${srcDir}sw.ts`,
              output: { format: "iife", entryFileNames: "sw.js" },
            },
          },
        });
      },
    },
  };
}
