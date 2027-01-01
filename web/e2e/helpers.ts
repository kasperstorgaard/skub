import type { BrowserContext } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";

import { resolveMoves } from "@/game/board.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { getLevel, type Level } from "@/game/levels.ts";
import { parsePuzzle } from "@/game/parser.ts";
import type { Score } from "@/game/score.ts";
import { solveSync } from "@/game/solver.ts";
import type { Move } from "@/game/types.ts";

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error("E2E_BASE_URL is required");

const secret = process.env.E2E_SECRET;
if (!secret) throw new Error("E2E_SECRET is required");

export type SeedUserInput = {
  name: string;
  theme?: string;
  email?: string;
  tutorialDone?: boolean;
};

export type SeededUser = {
  id: string;
  name: string;
};

export type SeedSolutionInput = {
  puzzleSlug: string;
  userId: string;
  name: string;
  moves: Move[];
  /** A lower level's solve: `moves` are the ones played after its start. */
  level?: Level;
};

/** A name no other run uses: a preview's store carries over between pushes. */
export function uniqueName(name: string) {
  return `${name}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Seeds a player through the e2e users endpoint; the id is server-made. */
export async function seedUser(input: SeedUserInput): Promise<SeededUser> {
  const res = await fetch(`${baseURL}/api/e2e/users`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Seed user failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

/** The stored profile of a player, or null when none was ever written. */
export async function getTestUser(
  userId: string,
): Promise<{ name: string | null } | null> {
  const res = await fetch(`${baseURL}/api/e2e/users/${userId}`, {
    headers: seedHeaders(),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Get user failed: ${res.status}`);
  return res.json();
}

/** Drops a player's stored record; their cookies stay. */
export async function clearTestUser(userId: string) {
  const res = await fetch(`${baseURL}/api/e2e/users/${userId}`, {
    method: "DELETE",
    headers: seedHeaders(),
  });
  if (!res.ok) throw new Error(`Clear user failed: ${res.status}`);
}

/** The player id in the browser's signed `session` cookie (the payload isn't secret). */
export async function getSessionPlayerId(
  context: BrowserContext,
): Promise<string> {
  const cookie = (await context.cookies()).find(
    ({ name }) => name === "session",
  );
  if (!cookie) throw new Error("No session cookie");
  const [payload] = cookie.value.split(".");
  const bytes = Uint8Array.fromBase64(payload, { alphabet: "base64url" });
  return JSON.parse(new TextDecoder().decode(bytes)).playerId;
}

/** Seeds a solve for a seeded player; the score follows the solve's own score. */
export async function seedSolution(
  input: SeedSolutionInput,
): Promise<{ id: string; score: Score }> {
  const res = await fetch(`${baseURL}/api/e2e/solutions`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Seed solution failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

/**
 * Makes the browser this player: the legacy `user_id` cookie the identity
 * middleware reads, and the consent choice that hides the banner. The launch
 * banner is closed too, unless `launchBanner` asks for it.
 */
export async function addUserCookie(
  context: BrowserContext,
  userId: string,
  { launchBanner = false }: { launchBanner?: boolean } = {},
) {
  await context.addCookies([
    { name: "user_id", value: userId, url: baseURL, httpOnly: true },
    { name: "tracking_id", value: "declined", url: baseURL },
    ...(launchBanner
      ? []
      : [{ name: "launch_dismissed", value: "1", url: baseURL }]),
  ]);
}

/**
 * Logs the browser in as a seeded player: a seeded session, held by the legacy
 * `auth_session` cookie the middleware reads, and the consent choice that
 * hides the banner. Login itself can't be driven (Auth0 has no test tenant).
 * With `syncedAt`, the device also holds the cookies of a sync made then.
 */
export async function addSessionCookie(
  context: BrowserContext,
  playerId: string,
  { syncedAt }: { syncedAt?: number } = {},
) {
  const res = await fetch(`${baseURL}/api/e2e/sessions`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify({ playerId, syncedAt }),
  });
  if (!res.ok) {
    throw new Error(`Seed session failed: ${res.status} ${await res.text()}`);
  }
  const { sessionId, ...synced } = (await res.json()) as {
    sessionId: string;
    profile?: string;
    progress?: string;
  };
  await context.addCookies([
    ...Object.entries(synced).map(([name, value]) => ({
      name,
      value,
      url: baseURL,
      httpOnly: true,
    })),
    { name: "auth_session", value: sessionId, url: baseURL, httpOnly: true },
    { name: "tracking_id", value: "declined", url: baseURL },
  ]);
}

/** Spends a puzzle's hint: the cookie is scoped to the puzzle's path. */
export async function addHintCookie(context: BrowserContext, slug: string) {
  const { hostname, pathname } = new URL(`/puzzles/${slug}`, baseURL);
  await context.addCookies([
    {
      name: "hint_used",
      value: "1",
      domain: hostname,
      path: pathname,
    },
  ]);
}

/** The optimal solution of a puzzle. Throws if it doesn't exist. */
export async function getPuzzleSolution(slug: string): Promise<Move[]> {
  return solveSync(await readPuzzle(slug));
}

/**
 * The optimal solution of the shorter puzzle a level plays, from the puzzle's
 * stored start for it. Throws if the puzzle has none.
 */
export async function getLevelPuzzleSolution(
  slug: string,
  level: "easy" | "medium",
): Promise<Move[]> {
  const puzzle = await readPuzzle(slug);
  const start = level === "easy" ? puzzle.easyStart : puzzle.mediumStart;
  if (!start) throw new Error(`No ${level} start: ${slug}`);
  return solveSync(resolveMoves(puzzle.board, start));
}

/** The moves a lower level plays for you. Throws if the puzzle has none. */
export async function getLevelStartMoves(
  slug: string,
  level: "easy" | "medium",
): Promise<Move[]> {
  const puzzle = await readPuzzle(slug);
  const start = level === "easy" ? puzzle.easyStart : puzzle.mediumStart;
  if (!start) throw new Error(`No ${level} start: ${slug}`);
  return start;
}

let releasedSlugs: Promise<string[]> | undefined;

/** The slug of the newest puzzle released today or before, a day of this week. */
export async function getLatestPuzzleSlug(): Promise<string> {
  const [latest] = await getReleasedPuzzleSlugs();
  return latest;
}

/** Released slugs, newest first: the order a streak walks them. */
export function getReleasedPuzzleSlugs(): Promise<string[]> {
  releasedSlugs ??= findReleasedPuzzleSlugs();
  return releasedSlugs;
}

async function findReleasedPuzzleSlugs(): Promise<string[]> {
  const dir = new URL("../../deno/static/puzzles/", import.meta.url);
  const today = getTodaysPuzzleNumber();
  const released = (
    await Promise.all(
      (await readdir(dir)).map(async (file) =>
        parsePuzzle(await readFile(new URL(file, dir), "utf8")),
      ),
    )
  ).filter(
    ({ number, hidden }) => number !== undefined && number <= today && !hidden,
  );
  return released
    .toSorted((a, b) => b.number! - a.number!)
    .map(({ slug }) => slug);
}

/** The level the puzzle's authored board sits at. */
export async function getAuthoredLevel(slug: string): Promise<Level> {
  return getLevel((await readPuzzle(slug)).minMoves);
}

/** Reads the corpus file directly: the app's loader needs the Worker. */
async function readPuzzle(slug: string) {
  const file = new URL(`../../deno/static/puzzles/${slug}.md`, import.meta.url);
  try {
    return parsePuzzle(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`Puzzle not found: ${slug}`, { cause: error });
  }
}

function seedHeaders() {
  return { "content-type": "application/json", "x-e2e-secret": secret ?? "" };
}
