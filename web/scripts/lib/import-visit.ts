// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Meets the new app as a browser from the old one would, with its cookies and
 * nothing else. Only GETs, and a visit writes nothing but cookies. The one
 * exception is the logout POST: it deletes only the session its own visit just minted,
 * and is sent a made-up `auth_session`, never an imported one.
 */

import { decodeProgress } from "../../src/game/progress.ts";
import type { Puzzle } from "../../src/game/types.ts";
import { inflate } from "../../src/lib/deflate.ts";
import type { Backup } from "../../src/server/deno-backup.ts";
import { eachAtOnce } from "./import-client.ts";
import {
  getMedian,
  judgeFresh,
  judgeLogout,
  judgePlayer,
  judgeProfile,
  judgeSession,
  judgeStale,
  judgeStreak,
  pickSpread,
  readCookie,
  readPayload,
} from "./import-judge.ts";
import { formatPlayers } from "./import-verdict.ts";

const SAMPLE = 50;
const TIMED = 5;
/** `docs/cloudflare-move/mission.md`: GET TTFB, warm, from EU. */
const BUDGET_MS = 150;

export type Visited = Pick<
  Backup,
  "solves" | "logins" | "sessions" | "players"
> & { puzzles: Pick<Puzzle, "slug" | "number">[] };

type Page = { path: string; cookie?: string };

/** A player and what is wrong with their visit. */
type Problem = { playerId: string; problem: string };

export async function visit(origin: URL, data: Visited) {
  console.log("\nVisiting as the old app's players.");
  await visitSessions(origin, data);
  await visitAnonymous(origin, data);
  await visitStale(origin, data);
  await visitLogout(origin, data);
  await visitProfileOnly(origin, data);
  await timePages(origin, data);
}

/** The Deno app's signed cookies, which the new key rejects: wrong name and theme, bad tags. */
function forgeLegacy(playerId: string) {
  const json = JSON.stringify({
    v: 1,
    id: playerId,
    name: "Forged",
    theme: "forged",
  });
  const profile = new TextEncoder()
    .encode(json)
    .toBase64({ alphabet: "base64url" });
  return `profile=${profile}.bad; progress=garbage.bad`;
}

/** A request with the given cookies; `ms` is the time to the first byte. */
async function get(origin: URL, path: string, cookie = "", method = "GET") {
  const start = performance.now();
  const response = await fetch(new URL(path, origin), {
    method,
    // No header without cookies, as a browser does: the app throws on an empty one.
    headers: { accept: "text/html", ...(cookie && { cookie }) },
    redirect: "manual",
  });
  const ms = performance.now() - start;
  await response.arrayBuffer();
  const setCookies = response.headers.getSetCookie();
  return { status: response.status, setCookies, ms };
}

async function visitSessions(origin: URL, data: Visited) {
  const { sessions, players, solves } = data;
  const byId = new Map(players.map((p) => [p.id, p]));
  const emails = new Map(players.map((p) => [p.id, p.email]));
  // The old app sets an email at every login: without one, pages show logged out.
  const withEmail = sessions.filter((s) => emails.get(s.playerId));
  const bare = sessions.filter((s) => !emails.get(s.playerId));
  const other = solves.find(
    (s) => s.playerId && s.playerId !== withEmail[0]?.playerId,
  )?.playerId;
  // Plain ones have no `profile`, as the index path; one has another player's
  // `user_id` beside it (the session wins), one the forged legacy cookies.
  const visits = [
    ...withEmail.map((session) => ({ session, beside: "", isForged: false })),
    ...withEmail.slice(0, 1).map((session) => ({
      session,
      beside: `; user_id=${other}`,
      isForged: false,
    })),
    ...withEmail.slice(0, 1).map((session) => ({
      session,
      beside: "",
      isForged: true,
    })),
  ];
  const problems: Problem[] = [];

  await eachAtOnce(visits, async ({ session, beside, isForged }) => {
    const { id: sessionId, playerId } = session;
    const { name, theme } = byId.get(playerId) ?? {};
    const expected = {
      playerId,
      sessionId,
      email: emails.get(playerId)!,
      name,
      theme,
    };
    const problem = await judged(async () => {
      const forged = isForged ? `; ${forgeLegacy(playerId)}` : "";
      const cookie = `auth_session=${sessionId}${beside}${forged}`;
      return judgeSession(await get(origin, "/profile", cookie), expected);
    });
    if (problem) problems.push({ playerId, problem });
  });

  report(
    `Old sessions still logged in (one with a user_id beside, one with forged cookies)`,
    visits.length,
    problems,
  );
  const bareIds = bare.map((s) => s.playerId);
  console.log(
    `Sessions without an email, shown as logged out: ${formatPlayers(bareIds)}`,
  );
  if (bare.length > 0) process.exitCode = 1;
}

/** The players who have only a `user_id`: a spread of them, and the busiest. */
function pickAnonymous({ solves, logins, sessions }: Visited) {
  const loggedIn = new Set([...logins, ...sessions].map((l) => l.playerId));
  const theirs = Map.groupBy(
    solves.filter((s) => s.playerId && !loggedIn.has(s.playerId)),
    (s) => s.playerId!,
  );
  const ids = [...theirs.keys()].toSorted();
  const [busiest] = ids.toSorted(
    (a, b) => theirs.get(b)!.length - theirs.get(a)!.length,
  );
  const picked = new Set(pickSpread(ids, SAMPLE));
  if (busiest) picked.add(busiest);
  return Array.from(picked, (playerId) => ({
    playerId,
    slugs: [...new Set(theirs.get(playerId)!.map((s) => s.slug))],
  }));
}

async function visitAnonymous(origin: URL, data: Visited) {
  const players = pickAnonymous(data);
  const byId = new Map(data.players.map((p) => [p.id, p]));
  const problems: Problem[] = [];
  let uncarried = 0;

  await eachAtOnce(players, async ({ playerId, slugs }) => {
    const problem = await judged(async () => {
      const cookie = `user_id=${playerId}; ${forgeLegacy(playerId)}`;
      const answer = await get(origin, "/profile", cookie);
      const unknown = judgePlayer(answer, playerId);
      if (unknown) return unknown;
      const lost = judgeProfile(answer.setCookies, { ...byId.get(playerId) });
      if (lost) return lost;

      const solved = await readSolved(answer.setCookies, data.puzzles);
      // Too big for a cookie: the app then reads it from the store each time.
      if (!solved) uncarried++;
      else return judgeStreak(solved, slugs, data.puzzles);
    });
    if (problem) problems.push({ playerId, problem });
  });

  report(
    "Players without a login, with their solves, streak, name and theme",
    players.length - uncarried,
    problems,
  );
  console.log(`Progress too big for a cookie, not compared: ${uncarried}`);
}

/** A dead `auth_session` beside a `user_id`: the player is still known, the cookie cleared. */
async function visitStale(origin: URL, data: Visited) {
  const [first] = pickAnonymous(data);
  if (!first) return;
  const { playerId } = first;
  const problem = await judged(async () => {
    const cookie = `auth_session=${crypto.randomUUID()}; user_id=${playerId}`;
    return judgeStale(await get(origin, "/profile", cookie), playerId);
  });
  report(
    "Stale auth_session falls through to user_id",
    1,
    toProblems(playerId, problem),
  );
}

/** Logout with a made-up `auth_session`: clears every identity cookie, the next visit is new. */
async function visitLogout(origin: URL, data: Visited) {
  const [first] = pickAnonymous(data);
  if (!first) return;
  const { playerId } = first;
  const problem = await judged(async () => {
    const minted = await get(origin, "/profile", `user_id=${playerId}`);
    const session = readCookie(minted.setCookies, "session");
    const cookie = `session=${session}; user_id=${playerId}; auth_session=${crypto.randomUUID()}`;
    const bye = await get(origin, "/auth/logout", cookie, "POST");
    const cleared = judgeLogout(bye);
    if (cleared) return cleared;
    return judgeFresh(await get(origin, "/profile"), playerId);
  });
  report(
    "Logout clears every cookie, next visit is a new player",
    1,
    toProblems(playerId, problem),
  );
}

/** Players with a name or theme and nothing else: no solve, no login. */
function pickProfileOnly({ players, solves, logins, sessions }: Visited) {
  const known = new Set([
    ...solves.map((s) => s.playerId),
    ...logins.map((l) => l.playerId),
    ...sessions.map((s) => s.playerId),
  ]);
  const ids = players
    .filter((p) => (p.name || p.theme) && !known.has(p.id))
    .toSorted((a, b) => a.id.localeCompare(b.id));
  return pickSpread(ids, SAMPLE);
}

async function visitProfileOnly(origin: URL, data: Visited) {
  const players = pickProfileOnly(data);
  const problems: Problem[] = [];

  await eachAtOnce(players, async ({ id, name, theme }) => {
    const problem = await judged(async () => {
      const cookie = `user_id=${id}; ${forgeLegacy(id)}`;
      const answer = await get(origin, "/profile", cookie);
      return (
        judgePlayer(answer, id) ??
        judgeProfile(answer.setCookies, { name, theme })
      );
    });
    if (problem) problems.push({ playerId: id, problem });
  });

  report(
    "Players with only a profile, name and theme kept",
    players.length,
    problems,
  );
}

function toProblems(playerId: string, problem: string | undefined): Problem[] {
  return problem ? [{ playerId, problem }] : [];
}

/** The puzzles the `progress` cookie holds; unset when none was set. */
async function readSolved(setCookies: string[], puzzles: Visited["puzzles"]) {
  const payload = readPayload(setCookies, "progress");
  if (!payload) return undefined;
  // Version, the id's length, the id, then the deflated progress.
  const bytes = await inflate(payload.subarray(2 + payload[1]));
  const { progress, score } = decodeProgress(bytes, puzzles);
  return new Set([...Object.keys(progress), ...Object.keys(score)]);
}

/** A request that fails is a problem too; its message could hold a cookie. */
async function judged(judge: () => Promise<string | undefined>) {
  try {
    return await judge();
  } catch {
    return "request failed";
  }
}

function report(title: string, total: number, problems: Problem[]) {
  console.log(`${title}: ${total - problems.length} of ${total}`);
  const grouped = Map.groupBy(problems, (p) => p.problem);
  for (const [problem, group] of grouped) {
    const ids = group.map((p) => p.playerId);
    console.log(`  ${problem}: ${formatPlayers(ids)}`);
  }
  if (problems.length > 0) process.exitCode = 1;
}

/** The pages with the most to read. */
function pickPages({ solves, sessions }: Visited): Page[] {
  const bySlug = Map.groupBy(solves, (s) => s.slug);
  const [busiest] = [...bySlug].toSorted((a, b) => b[1].length - a[1].length);
  const counts = Map.groupBy(solves, (s) => s.playerId);
  const [session] = sessions.toSorted(
    (a, b) =>
      (counts.get(b.playerId)?.length ?? 0) -
      (counts.get(a.playerId)?.length ?? 0),
  );
  return [
    ...(busiest ? [{ path: `/puzzles/${busiest[0]}/solutions` }] : []),
    { path: "/highscore" },
    { path: "/highscore?period=all" },
    // As on the first visit after the switch: everything read from the store.
    ...(session
      ? [{ path: "/profile", cookie: `auth_session=${session.id}` }]
      : []),
  ];
}

async function timePages(origin: URL, data: Visited) {
  console.log(
    `Time to first byte, median of ${TIMED} (budget ${BUDGET_MS} ms):`,
  );
  for (const { path, cookie } of pickPages(data)) {
    const times: number[] = [];
    // oxlint-disable-next-line no-await-in-loop -- one page at a time, unhurried
    const problem = await judged(async () => {
      // The first warms the page up and isn't counted.
      for (let i = 0; i <= TIMED; i++) {
        // oxlint-disable-next-line no-await-in-loop -- timed one at a time
        const answer = await get(origin, path, cookie);
        if (answer.status !== 200) return `HTTP ${answer.status}`;
        if (i > 0) times.push(answer.ms);
      }
    });
    if (problem) {
      process.exitCode = 1;
      console.log(`  ${path}: ${problem}`);
      continue;
    }
    const median = Math.round(getMedian(times));
    const warning = median > BUDGET_MS ? " (over budget)" : "";
    console.log(`  ${path}: ${median} ms${warning}`);
  }
}
