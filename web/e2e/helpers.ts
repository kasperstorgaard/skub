import type { BrowserContext } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";

import { resolveMoves } from "@/game/board.ts";
import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { parsePuzzle } from "@/game/parser.ts";
import { solveSync } from "@/game/solver.ts";
import type { Move, SkillLevel } from "@/game/types.ts";

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error("E2E_BASE_URL is required");

const secret = process.env.E2E_SECRET;
if (!secret) throw new Error("E2E_SECRET is required");

export type SeedUserInput = {
  name: string;
  skillLevel?: SkillLevel | null;
  theme?: string;
  email?: string;
};

export type SeededUser = {
  id: string;
  name: string;
  skillLevel: SkillLevel | null;
};

export type SeedSolutionInput = {
  puzzleSlug: string;
  userId: string;
  name: string;
  moves: Move[];
  flash?: boolean;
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

/** Seeds a solve for a seeded player; the stars follow the solve's own score. */
export async function seedSolution(
  input: SeedSolutionInput,
): Promise<{ id: string; stars: string[] }> {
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
 * middleware reads, and the consent choice that hides the banner.
 */
export async function addUserCookie(context: BrowserContext, userId: string) {
  await context.addCookies([
    { name: "user_id", value: userId, url: baseURL, httpOnly: true },
    { name: "tracking_id", value: "declined", url: baseURL },
  ]);
}

/**
 * Logs the browser in as a seeded player: a seeded session, held by the legacy
 * `auth_session` cookie the middleware reads, and the consent choice that
 * hides the banner. Login itself can't be driven (Auth0 has no test tenant).
 */
export async function addSessionCookie(
  context: BrowserContext,
  playerId: string,
) {
  const res = await fetch(`${baseURL}/api/e2e/sessions`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify({ playerId }),
  });
  if (!res.ok) {
    throw new Error(`Seed session failed: ${res.status} ${await res.text()}`);
  }
  const { sessionId } = (await res.json()) as { sessionId: string };
  await context.addCookies([
    { name: "auth_session", value: sessionId, url: baseURL, httpOnly: true },
    { name: "tracking_id", value: "declined", url: baseURL },
  ]);
}

/** Leaves Flash on for a puzzle: the cookie is scoped to the puzzle's path. */
export async function addFlashCookie(context: BrowserContext, slug: string) {
  const { hostname, pathname } = new URL(`/puzzles/${slug}`, baseURL);
  await context.addCookies([
    {
      name: "flash_on",
      value: "1",
      domain: hostname,
      path: pathname,
      httpOnly: true,
    },
  ]);
}

/** Locks a puzzle at a level, the highest by default, as picking it does: the cookie is scoped to the puzzle's path. */
export async function addLevelLockCookie(
  context: BrowserContext,
  slug: string,
  level: "easy" | "medium" | "hard" = "hard",
) {
  const { hostname, pathname } = new URL(`/puzzles/${slug}`, baseURL);
  await context.addCookies([
    {
      name: "level_lock",
      value: level,
      domain: hostname,
      path: pathname,
      httpOnly: true,
    },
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
      httpOnly: true,
    },
  ]);
}

/** Answers the Flash dialog for the whole site, as a week-long cookie does. */
export async function addFlashExplainedCookie(context: BrowserContext) {
  await context.addCookies([
    {
      name: "flash_explained",
      value: "1",
      url: baseURL,
      httpOnly: true,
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
