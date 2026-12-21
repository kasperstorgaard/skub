import type { BrowserContext } from "playwright";

import type { Solution, User } from "#/db/types.ts";
import { withFlashStart } from "#/game/flash.ts";
import { getPuzzle } from "#/game/loader.ts";
import { solveSync } from "#/game/solver.ts";
import type { Move } from "#/game/types.ts";

export const BASE_URL = Deno.env.get("BASE_URL") ?? "http://localhost:5173";

const E2E_SECRET = Deno.env.get("E2E_SECRET");

export type SeedUserInput =
  & { name: string }
  & Partial<Omit<User, "id" | "name">>;

/**
 * A test name no other run uses: runs share the preview database, and leftover
 * players under the same name would show up twice.
 */
export function uniqueName(name: string) {
  return `${name}-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Seeds a user via the e2e users endpoint.
 * Returns the created User (with server-generated id).
 */
export async function seedUser(input: SeedUserInput): Promise<User> {
  const res = await fetch(`${BASE_URL}/api/e2e/users`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Seed user failed: ${res.status} ${text}`);
  }
  return res.json();
}

/**
 * Reads the stored user record, or `null` if none has been written.
 */
export async function getTestUser(userId: string): Promise<User | null> {
  const res = await fetch(`${BASE_URL}/api/e2e/users/${userId}`, {
    headers: seedHeaders(),
  });
  if (res.status === 404) {
    await res.body?.cancel();
    return null;
  }
  if (!res.ok) throw new Error(`Get user failed: ${res.status}`);
  return res.json();
}

/**
 * Deletes all KV entries for the given test user (including solutions).
 * Idempotent.
 */
export async function clearTestUser(userId: string) {
  const res = await fetch(`${BASE_URL}/api/e2e/users/${userId}`, {
    method: "DELETE",
    headers: seedHeaders(),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Teardown failed: ${res.status} ${text}`);
}

/**
 * Adds the user_id cookie to a Playwright browser context so the server
 * can look up the seeded user record.
 */
export async function addUserCookie(context: BrowserContext, userId: string) {
  await context.addCookies([
    {
      name: "user_id",
      value: userId,
      url: BASE_URL,
      httpOnly: true,
    },
    // Suppress the cookie consent banner for test users
    {
      name: "tracking_id",
      value: "declined",
      url: BASE_URL,
    },
  ]);
}

/**
 * Seeds a login session for an existing user, as a finished Auth0 login
 * would leave it. Returns the session id.
 */
export async function seedSession(userId: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/e2e/sessions`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Seed session failed: ${res.status} ${text}`);
  }
  return (await res.json()).sessionId;
}

/**
 * Adds the auth_session cookie to a Playwright browser context, which logs
 * the browser in as the session's user.
 */
export async function addSessionCookie(
  context: BrowserContext,
  sessionId: string,
) {
  await context.addCookies([
    { name: "auth_session", value: sessionId, url: BASE_URL, httpOnly: true },
  ]);
}

/**
 * Seeds a solution for an existing user.
 * Returns the created Solution (with server-generated id).
 */
export async function seedSolution(
  input: Omit<Solution, "id">,
): Promise<Solution> {
  const res = await fetch(`${BASE_URL}/api/e2e/solutions`, {
    method: "POST",
    headers: seedHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Seed solution failed: ${res.status} ${text}`);
  }
  return res.json();
}

/**
 * Loads a puzzle by slug and returns the optimal solution moves.
 * Throws if the puzzle doesn't exist.
 */
// TODO: rename to getPuzzleSolution
export async function solvePuzzle(slug: string): Promise<Move[]> {
  const puzzle = await getPuzzle(slug);
  if (!puzzle) throw new Error(`Puzzle not found: ${slug}`);
  return solveSync(puzzle);
}

/**
 * The optimal solution of the shorter puzzle Flash plays, from the puzzle's
 * stored Flash start. Throws if the puzzle has none.
 */
export async function solveFlashPuzzle(slug: string): Promise<Move[]> {
  const puzzle = await getPuzzle(slug);
  if (!puzzle?.flashStart) throw new Error(`No Flash start: ${slug}`);
  return solveSync(withFlashStart(puzzle, puzzle.flashStart));
}

function seedHeaders() {
  return {
    "content-type": "application/json",
    "x-e2e-secret": E2E_SECRET ?? "",
  };
}
