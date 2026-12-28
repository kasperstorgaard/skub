// Temporary: goes with the switch to skub.app, with server/switch-check.ts.
import type { APIRoute } from "astro";

import { computeUserStats } from "@/game/streak.ts";
import { describeSwitch } from "@/server/switch-check.ts";

export const GET: APIRoute = ({ locals }) => {
  const { profile, progress } = locals.player;
  const stats = computeUserStats([], progress.progress, progress.score);
  const found = describeSwitch({
    ...locals.identity,
    // Only a profile read from a stored record is stamped
    hasData: profile.syncedAt !== undefined,
    isLoggedIn: Boolean(profile.email),
    name: profile.name,
    solved: stats.totalSolves,
  });
  return new Response(`${found}\nTemporary page, removed after the switch\n`);
};

// Or a POST renders the 404 page, cookies and all
export const ALL: APIRoute = () =>
  new Response(null, { status: 405, headers: { allow: "GET" } });
