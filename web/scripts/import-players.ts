// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Sends the old app's players, logins, sessions and solves to the new app. Without `--confirm` it only counts.
 * Running it again is safe: solves there already are skipped, the rest is the
 * old app's again.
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
import { readBackup } from "../src/server/deno-backup.ts";
import { toAccounts } from "./lib/import-accounts.ts";

const CORPUS = join(import.meta.dir, "../../deno/static/puzzles");
type Target = { url: URL; secret: string };

const AT_ONCE = 4;
// Each player is a Durable Object call; 40 stays under any plan's limit per request.
const PLAYERS_AT_ONCE = 40;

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
const { solves, unknownPuzzles, players, logins, sessions } = readBackup(
  lines,
  puzzles,
);

report();
if (values.confirm) await send(endpoint);
else console.log("\nNothing sent. Add --confirm to send.");

function report() {
  const anonymous = solves.filter((solve) => solve.playerId === null);
  console.log(`Players: ${players.length}`);
  console.log(`Logins: ${logins.length}`);
  console.log(`Sessions: ${sessions.length}`);
  console.log(`Solves: ${solves.length}`);
  console.log(`Without a player: ${anonymous.length}`);
  console.log("On unknown puzzles, left out:");
  for (const [slug, count] of Object.entries(unknownPuzzles)) {
    console.log(`  ${slug}: ${count}`);
  }
}

/** Players first: names must be there before their solves. */
async function send(url: URL) {
  const secret = process.env.IMPORT_SECRET;
  if (!secret) throw new Error("IMPORT_SECRET is not set");
  const target = { url, secret };

  await sendPlayers(target);
  await sendAll(target, [
    { label: "logins and sessions", body: { logins, sessions } },
  ]);
  await sendSolves(target);
}

async function sendPlayers(target: Target) {
  const accounts = toAccounts(players, sessions);
  const jobs = [];
  for (let start = 0; start < accounts.length; start += PLAYERS_AT_ONCE) {
    const chunk = accounts.slice(start, start + PLAYERS_AT_ONCE);
    const label = `players ${start + 1}-${start + chunk.length}`;
    jobs.push({ label, body: { players: chunk } });
  }

  const results = await sendAll<{ players: number }>(target, jobs);
  const sent = results.reduce((sum, result) => sum + result.players, 0);
  console.log(`\nPlayers sent: ${sent} of ${accounts.length}`);
}

async function sendSolves(target: Target) {
  const jobs = [...Map.groupBy(solves, (solve) => solve.slug)].map(
    ([slug, group]) => ({
      label: slug,
      // The store takes them oldest first.
      body: { slug, solves: group.toSorted((a, b) => a.at - b.at) },
    }),
  );

  const results = await sendAll<{ added: number; skipped: number }>(
    target,
    jobs,
  );
  const added = results.reduce((sum, result) => sum + result.added, 0);
  const skipped = results.reduce((sum, result) => sum + result.skipped, 0);
  console.log(`Solves added: ${added}`);
  console.log(`Solves skipped: ${skipped}`);
}

/** A few at a time; a failed one is named, the rest go on, and the exit is 1. */
async function sendAll<T>(
  target: Target,
  jobs: { label: string; body: object }[],
): Promise<T[]> {
  const queue = [...jobs];
  const results: T[] = [];

  async function work() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      try {
        // oxlint-disable-next-line no-await-in-loop -- each worker sends one at a time
        results.push(await post<T>(target, job.body));
      } catch (error) {
        process.exitCode = 1;
        console.error(`Failed: ${job.label}: ${(error as Error).message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return results;
}

async function post<T>({ url, secret }: Target, body: object): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-import-secret": secret,
    },
    body: JSON.stringify(body),
    // The secret goes only where `--to` points.
    redirect: "error",
  });
  // The status only: a response body could name players.
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}
