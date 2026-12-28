// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Compares the new app with a backup, after its outboxes have drained. */

import type { DirectoryCheck } from "../../src/db/auth-store.ts";
import type { ScoresCheck } from "../../src/db/highscore-store.ts";
import type { Undelivered } from "../../src/db/outbox.ts";
import type { SolvesCheck } from "../../src/db/puzzle-store.ts";
import type { Backup } from "../../src/server/deno-backup.ts";
import type { toAccounts } from "./import-accounts.ts";
import { sendAll, toChunks, type Target } from "./import-client.ts";
import {
  formatPlayers,
  formatVerdict,
  listStarDifferences,
} from "./import-verdict.ts";

const PATH = "/api/import/check";
const PAUSE_MS = 10_000;
const LIMIT_MS = 10 * 60_000;
const PLAYERS_AT_ONCE = 40;
const SCORES_AT_ONCE = 1000;

export type Expected = Pick<
  Backup,
  "solves" | "logins" | "sessions" | "scores" | "feedback"
> & {
  accounts: ReturnType<typeof toAccounts>;
  /** Solves on puzzles the new app doesn't have. */
  leftOut: number;
};

/** Prints what is off, and sets the exit code to 1 if anything is. */
export async function check(target: Target, expected: Expected) {
  console.log("\nChecking what arrived.");
  const results = [
    await waitForDelivery(target, expected),
    await checkSolves(target, expected),
    await checkDirectory(target, expected),
    await checkPlayers(target, expected),
    await checkStars(target, expected),
    await checkFeedback(target, expected),
  ];
  const isOff = !results.every(Boolean) || Boolean(process.exitCode);
  if (isOff) process.exitCode = 1;
  const { leftOut } = expected;
  console.log(`\n${formatVerdict({ isOff, leftOut })}`);
}

/** Polls until no solve is on its way, or the time is up. */
async function waitForDelivery(target: Target, { solves }: Expected) {
  const deadline = Date.now() + LIMIT_MS;
  let left = [...new Set(solves.map((solve) => solve.slug))];
  const dead = new Map<string, number>();

  while (left.length > 0) {
    const jobs = left.map((slug) => ({ label: slug, body: { slug } }));
    // oxlint-disable-next-line no-await-in-loop -- one round at a time
    const answers = await sendAll<Undelivered>(target, { path: PATH, jobs });
    // An unanswered puzzle has failed the run already: not asked again.
    left = answers.filter((a) => a.result.waiting > 0).map((a) => a.label);
    for (const { label, result } of answers) dead.set(label, result.dead);
    if (left.length === 0 || Date.now() > deadline) break;
    console.log(`Waiting for ${left.length} puzzles.`);
    // oxlint-disable-next-line no-await-in-loop -- the pause between rounds
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }

  const given = [...dead].filter(([, count]) => count > 0);
  console.log(`Puzzles with solves still waiting: ${left.length}`);
  for (const slug of left) console.log(`  ${slug}`);
  console.log(`Puzzles with solves given up on: ${given.length}`);
  for (const [slug, count] of given) console.log(`  ${slug}: ${count}`);
  return left.length === 0 && given.length === 0;
}

async function checkSolves(target: Target, { solves }: Expected) {
  const jobs = [...Map.groupBy(solves, (solve) => solve.slug)].map(
    ([slug, group]) => ({ label: slug, body: { slug, solves: group } }),
  );
  const answers = await sendAll<SolvesCheck>(target, { path: PATH, jobs });

  const missing = answers.filter((a) => a.result.missing > 0);
  console.log(`Puzzles missing solves: ${missing.length}`);
  for (const { label, result } of missing) {
    console.log(`  ${label}: ${result.missing}`);
  }
  const repeats = answers.filter((a) => a.result.repeats > 0);
  console.log(`Puzzles with a repeated path, stored once: ${repeats.length}`);
  for (const { label, result } of repeats) {
    console.log(`  ${label}: ${result.repeats}`);
  }
  return missing.length === 0;
}

async function checkDirectory(target: Target, expected: Expected) {
  const { logins, sessions } = expected;
  const jobs = [{ label: "logins", body: { logins, sessions } }];
  const [answer] = await sendAll<DirectoryCheck>(target, { path: PATH, jobs });
  if (!answer) return false;

  const { result } = answer;
  console.log(`Logins off: ${formatPlayers(result.logins)}`);
  console.log(`Sessions on another player: ${formatPlayers(result.sessions)}`);
  return result.logins.length === 0 && result.sessions.length === 0;
}

async function checkPlayers(target: Target, { accounts, solves }: Expected) {
  // Players known only by their solves are registered too.
  const known = new Set(accounts.map(({ id }) => id));
  const solvers = new Set(
    solves.flatMap(({ playerId }) =>
      playerId && !known.has(playerId) ? [playerId] : [],
    ),
  );
  const everyone = [
    ...accounts,
    ...Array.from(solvers, (id) => ({ id, sessions: [] })),
  ];
  const jobs = toChunks(everyone, PLAYERS_AT_ONCE).map(({ chunk, range }) => ({
    label: `players ${range}`,
    body: { players: chunk },
  }));
  const answers = await sendAll<{
    names: string[];
    rankingNames: string[];
    sessions: string[];
    unregistered: string[];
  }>(target, { path: PATH, jobs });

  const names = answers.flatMap((a) => a.result.names);
  const ranking = answers.flatMap((a) => a.result.rankingNames);
  const sessions = answers.flatMap((a) => a.result.sessions);
  const unregistered = answers.flatMap((a) => a.result.unregistered);
  console.log(`Names off: ${formatPlayers(names)}`);
  console.log(`Names off in the high score: ${formatPlayers(ranking)}`);
  console.log(`Sessions not on their player: ${formatPlayers(sessions)}`);
  console.log(`Players not registered: ${formatPlayers(unregistered)}`);
  const off = [names, ranking, sessions, unregistered];
  return off.every((ids) => ids.length === 0);
}

async function checkStars(target: Target, { scores, logins }: Expected) {
  const jobs = toChunks(scores, SCORES_AT_ONCE).map(({ chunk, range }) => ({
    label: `stars ${range}`,
    body: { scores: chunk },
  }));
  const answers = await sendAll<ScoresCheck>(target, { path: PATH, jobs });

  const off = listStarDifferences(
    {
      lower: answers.flatMap((a) => a.result.lower),
      higher: answers.flatMap((a) => a.result.higher),
    },
    logins,
  );
  console.log(`Stars off, of ${scores.length}: ${formatPlayers(off)}`);
  return off.length === 0;
}

async function checkFeedback(target: Target, { feedback }: Expected) {
  const jobs = toChunks(feedback, PLAYERS_AT_ONCE).map(({ chunk, range }) => ({
    label: `feedback ${range}`,
    body: { feedback: chunk },
  }));
  const answers = await sendAll<{ missing: string[]; unrated: string[] }>(
    target,
    { path: PATH, jobs },
  );

  const missing = answers.flatMap((a) => a.result.missing);
  const unrated = answers.flatMap((a) => a.result.unrated);
  console.log(
    `Ratings and messages not stored, of ${feedback.length}: ${formatPlayers(missing)}`,
  );
  console.log(`Rated puzzles not on their player: ${formatPlayers(unrated)}`);
  return missing.length === 0 && unrated.length === 0;
}
