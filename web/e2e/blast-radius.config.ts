// oxlint-disable skub/use-hash-alias -- scripts/ is outside the #/ alias
import type { BlastRadiusConfig } from "../scripts/lib/blast-radius.ts";

/**
 * Which e2e tests a changed file runs. First match wins; a changed file
 * matching nothing fails the check. Paths are relative to web/; files outside
 * web/ keep their repo paths.
 *
 * - none: can't change what a player sees
 * - full: shared by every page, runs every test
 * - dep: runs the tests that reach it through the import graph; unit tests
 *   land here too and select nothing, since no page imports them
 */
export default [
  // The selector itself, in folders that otherwise run nothing
  ["e2e/blast-radius.config.ts", "full"],
  ["scripts/select-e2e-tests.ts", "full"],
  ["scripts/lib/blast-radius.ts", "full"],
  [".github/workflows/web.yml", "full"],

  ["**/*.md", "none"],
  ["**/.DS_Store", "none"],
  ["e2e/.gitkeep", "none"],
  ["scripts/**", "none"],
  ["plugins/**", "none"],
  [".oxlintrc.json", "none"],
  [".oxfmtrc.json", "none"],
  ["bunfig.toml", "none"],
  // The Deno app and repo-wide files
  ["deno/**", "none"],
  ["docs/**", "none"],
  ["specs/**", "none"],
  [".github/**", "none"],
  [".claude/**", "none"],
  [".gitignore", "none"],
  ["LICENSE", "none"],

  ["package.json", "full"],
  ["bun.lock", "full"],
  [".npmrc", "full"],
  ["tsconfig.json", "full"],
  ["playwright.config.ts", "full"],
  ["astro.config.*", "full"],
  ["cloudflare.config.ts", "full"],
  ["public/**", "full"],
  ["src/layouts/**", "full"],
  ["src/middleware.*", "full"],
  // Not reachable from a page or test import graph root
  ["src/worker.ts", "full"],
  ["src/db/**", "full"],
  ["src/server/**", "full"],
  ["**/*.css", "full"],
  // Called by fetch and form posts the import graph can't see
  ["src/pages/api/**", "full"],
  ["src/pages/auth/**", "full"],

  ["src/**", "dep"],
  ["e2e/**", "dep"],
] satisfies BlastRadiusConfig;
