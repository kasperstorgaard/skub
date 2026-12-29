// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Sends the old app's players, logins, sessions, solves and feedback to the new app, then
 * checks they arrived and visits it as the old app's players; exits 1 when not. Without `--confirm` or `--check`
 * it only counts. Running it again is safe: solves there already are skipped,
 * the rest is the old app's again.
 *
 * Fetch a file first. It holds personal data, so keep it outside the repo:
 *   gcloud storage cp gs://skub-kv-backups/players/<hour>.jsonl <dir>
 *
 * Usage (from web/):
 *   bun run import-players <file> --to <origin>
 *   IMPORT_SECRET=... bun run import-players <file> --to <origin> --confirm
 *   IMPORT_SECRET=... bun run import-players <file> --to <origin> --check
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { parsePuzzle } from "../src/game/parser.ts";
import { readBackup } from "../src/server/deno-backup.ts";
import { toAccounts } from "./lib/import-accounts.ts";
import { check } from "./lib/import-check.ts";
import { sendAll, toChunks, type Target } from "./lib/import-client.ts";
import { formatVerdict } from "./lib/import-verdict.ts";
import { visit } from "./lib/import-visit.ts";

const CORPUS = join(import.meta.dir, "../../deno/static/puzzles");
// Each player is a Durable Object call; 40 stays under any plan's limit per request.
const PLAYERS_AT_ONCE = 40;
const PATH = "/api/import";

const { values, positionals } = parseArgs({
  options: {
    to: { type: "string" },
    confirm: { type: "boolean" },
    check: { type: "boolean" },
  },
  allowPositionals: true,
});
const [file] = positionals;
if (!file || !values.to) {
  throw new Error(
    "Usage: import-players <file> --to <origin> [--confirm | --check]",
  );
}
const origin = new URL(values.to);
// The secret is a header: never in the clear.
if (origin.protocol !== "https:") throw new Error("--to must be https");

const puzzles = readdirSync(CORPUS)
  .filter((name) => name.endsWith(".md"))
  .map((name) => parsePuzzle(readFileSync(join(CORPUS, name), "utf8")));
const lines = readFileSync(file, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const backup = readBackup(lines, puzzles);
const {
  solves,
  unknownPuzzles,
  flashLeftOut,
  players,
  logins,
  sessions,
  scores,
  feedback,
} = backup;
// Known by nothing else: sent too, so they are registered and checked.
const others = [...solves, ...feedback].flatMap(
  ({ playerId }) => playerId ?? [],
);
const accounts = toAccounts(players, sessions, others);

report();
// An empty list would pass every check.
if ([solves, players, scores, logins, sessions].some((list) => !list.length)) {
  throw new Error(
    "The file has no solves, players, scores, logins or sessions",
  );
}
if (values.confirm || values.check) await run(origin);
else console.log("\nNothing sent. Add --confirm to send.");

function report() {
  const anonymous = solves.filter((solve) => solve.playerId === null);
  console.log(`Players: ${players.length}`);
  console.log(`Logins: ${logins.length}`);
  console.log(`Sessions: ${sessions.length}`);
  console.log(`Solves: ${solves.length}`);
  console.log(`Ratings and messages: ${feedback.length}`);
  console.log(`Without a player: ${anonymous.length}`);
  console.log(`Flash solves left out: ${flashLeftOut}`);
  console.log("On unknown puzzles, left out:");
  for (const [slug, count] of Object.entries(unknownPuzzles)) {
    console.log(`  ${slug}: ${count}`);
  }
}

async function run(to: URL) {
  const secret = process.env.IMPORT_SECRET;
  if (!secret) throw new Error("IMPORT_SECRET is not set");
  const target = { origin: to, secret };

  if (values.confirm) await send(target);
  await check(target, {
    solves,
    logins,
    sessions,
    scores,
    accounts,
    feedback,
  });
  await visit(to, { solves, logins, sessions, players, puzzles });

  const leftOut = Object.values(unknownPuzzles).reduce((a, b) => a + b, 0);
  const isOff = Boolean(process.exitCode);
  console.log(`\n${formatVerdict({ isOff, leftOut })}`);
}

/** Players first: names must be there before their solves. */
async function send(target: Target) {
  await sendPlayers(target);
  await sendAll(target, {
    path: PATH,
    jobs: [{ label: "logins and sessions", body: { logins, sessions } }],
  });
  await sendSolves(target);
  await sendFeedback(target);
}

async function sendFeedback(target: Target) {
  const jobs = toChunks(feedback, PLAYERS_AT_ONCE).map(({ chunk, range }) => ({
    label: `feedback ${range}`,
    body: { feedback: chunk },
  }));

  const answers = await sendAll<{ feedback: number }>(target, {
    path: PATH,
    jobs,
  });
  const sent = answers.reduce((sum, a) => sum + a.result.feedback, 0);
  console.log(`Ratings and messages sent: ${sent} of ${feedback.length}`);
}

async function sendPlayers(target: Target) {
  const jobs = toChunks(accounts, PLAYERS_AT_ONCE).map(({ chunk, range }) => ({
    label: `players ${range}`,
    body: { players: chunk },
  }));

  const answers = await sendAll<{ players: number }>(target, {
    path: PATH,
    jobs,
  });
  const sent = answers.reduce((sum, a) => sum + a.result.players, 0);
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

  const answers = await sendAll<{ added: number; skipped: number }>(target, {
    path: PATH,
    jobs,
  });
  const added = answers.reduce((sum, a) => sum + a.result.added, 0);
  const skipped = answers.reduce((sum, a) => sum + a.result.skipped, 0);
  console.log(`Solves added: ${added}`);
  console.log(`Solves skipped: ${skipped}`);
}
