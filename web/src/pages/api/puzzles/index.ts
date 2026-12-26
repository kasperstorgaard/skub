import type { APIRoute } from "astro";

import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { listForDevice } from "@/game/recommendation.ts";
import { getPuzzleManifest } from "@/server/puzzles.ts";

/** The puzzles the player's device keeps; the service worker stores the answer. */
export const GET: APIRoute = async ({ locals }) => {
  const manifest = await getPuzzleManifest();
  const today = getTodaysPuzzleNumber();
  return Response.json(
    listForDevice(locals.player.progress, { manifest, today }),
  );
};
