// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Sends the old app's solves to the new app. Without `--confirm` it only counts.
 * Running it again is safe: what is there already is skipped.
 *
 * Fetch a file first. It holds personal data, so keep it outside the repo:
 *   gcloud storage cp gs://skub-kv-backups/players/<hour>.jsonl <dir>
 *
 * Usage (from web/):
 *   bun run import-players <file> --to <origin>
 *   IMPORT_SECRET=... bun run import-players <file> --to <origin> --confirm
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { parsePuzzle } from "../src/game/parser.ts";
import { readBackup, type ImportedSolve } from "../src/server/deno-backup.ts";

const CORPUS = join(import.meta.dir, "../../deno/static/puzzles");
const AT_ONCE = 4;

const { values, positionals } = parseArgs({
  options: { to: { type: "string" }, confirm: { type: "boolean" } },
  allowPositionals: true,
});
const [file] = positionals;
if (!file || !values.to) {
  throw new Error("Usage: import-players <file> --to <origin> [--confirm]");
}
const endpoint = new URL("/api/import", values.to);
// The secret is a header: never in the clear.
if (endpoint.protocol !== "https:") throw new Error("--to must be https");

const puzzles = readdirSync(CORPUS)
  .filter((name) => name.endsWith(".md"))
  .map((name) => parsePuzzle(readFileSync(join(CORPUS, name), "utf8")));
const lines = readFileSync(file, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const { solves, unknownPuzzles } = readBackup(lines, puzzles);

report();
if (values.confirm) await send(endpoint);
else console.log("\nNothing sent. Add --confirm to send.");

function report() {
  const anonymous = solves.filter((solve) => solve.playerId === null);
  console.log(`Solves: ${solves.length}`);
  console.log(`Without a player: ${anonymous.length}`);
  console.log("On unknown puzzles, left out:");
  for (const [slug, count] of Object.entries(unknownPuzzles)) {
    console.log(`  ${slug}: ${count}`);
  }
}

/** Sends puzzle by puzzle; a failed one is named and the rest go on. */
async function send(url: URL) {
  const secret = process.env.IMPORT_SECRET;
  if (!secret) throw new Error("IMPORT_SECRET is not set");

  const queue = [...Map.groupBy(solves, (solve) => solve.slug)];
  const total = { added: 0, skipped: 0, failed: 0 };

  async function work() {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [slug, group] = next;
      try {
        // oxlint-disable-next-line no-await-in-loop -- each worker sends one at a time
        const result = await post(url, secret!, { slug, solves: group });
        total.added += result.added;
        total.skipped += result.skipped;
      } catch (error) {
        total.failed++;
        console.error(`Failed: ${slug}: ${(error as Error).message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));

  console.log(`\nAdded: ${total.added}`);
  console.log(`Skipped: ${total.skipped}`);
  if (total.failed > 0) {
    console.log(`Failed puzzles: ${total.failed}`);
    process.exitCode = 1;
  }
}

async function post(
  url: URL,
  secret: string,
  body: { slug: string; solves: ImportedSolve[] },
): Promise<{ added: number; skipped: number }> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-import-secret": secret,
    },
    // The store takes them oldest first.
    body: JSON.stringify({
      ...body,
      solves: body.solves.toSorted((a, b) => a.at - b.at),
    }),
    // The secret goes only where `--to` points.
    redirect: "error",
  });
  // The status only: a response body could name players.
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
