import { chromium } from "playwright";
import type { Page } from "playwright";

import {
  addSessionCookie,
  addUserCookie,
  clearTestUser,
  seedSession,
  seedSolution,
  seedUser,
  type SeedUserInput,
  uniqueName,
} from "./helpers.ts";
import type { Solution, User } from "#/db/types.ts";

type ContextOptions = {
  javaScriptEnabled?: boolean;
  // Skips slide-in animations, which stall a no-JS click while they move
  reducedMotion?: "reduce";
};

// puzzleSlug + moves are required; name and userId default from the current user
type AddSolutionInput = Omit<Solution, "id" | "name" | "userId"> & {
  name?: string;
  userId?: string;
};

export type Fixtures = {
  page: Page;
  asUser: (input: SeedUserInput) => Promise<User & { name: string }>;
  logIn: () => Promise<void>;
  addSolution: (input: AddSolutionInput) => Promise<Solution>;
  teardown: () => Promise<void>;
};

export async function setup(opts?: ContextOptions): Promise<Fixtures> {
  const browser = await chromium.launch({
    args: ["--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({
    javaScriptEnabled: opts?.javaScriptEnabled ?? true,
    reducedMotion: opts?.reducedMotion,
  });

  const page = await context.newPage();

  let currentUser: User | undefined;

  return {
    page,
    async asUser(input: SeedUserInput) {
      const name = uniqueName(input.name);
      const user = await seedUser({ ...input, name });
      await addUserCookie(context, user.id);
      currentUser = user;
      return { ...user, name };
    },
    async logIn() {
      if (!currentUser) throw new Error("Call asUser() before logIn()");
      await addSessionCookie(context, await seedSession(currentUser.id));
    },
    async addSolution(input: AddSolutionInput) {
      if (!currentUser?.name) {
        throw new Error("Call asUser() before addSolution()");
      }
      const solution = await seedSolution({
        name: currentUser.name,
        userId: currentUser.id,
        ...input,
      });
      // Seeding skips the app, so drop the stale cookie to force a rebuild.
      await context.clearCookies({ name: "progress" });
      return solution;
    },
    teardown: async () => {
      // Clean up the seeded user, or fall back to the cookie for users
      // created through the app UI (e.g. new-user flow tests).
      const userId = currentUser?.id ??
        (await context.cookies()).find((c) => c.name === "user_id")?.value;
      if (userId) await clearTestUser(userId);
      await context.close();
      await browser.close();
    },
  };
}

export { expect } from "playwright/test";
