import type { APIRoute } from "astro";

import { getTodaysPuzzleNumber } from "@/game/date.ts";
import { listForDevice } from "@/game/recommendation.ts";
import { getPuzzleManifest } from "@/server/puzzles.ts";

/** The slugs of the puzzles the player's device keeps, in the order it saves them. */
export const GET: APIRoute = async ({ locals }) => {
  const manifest = await getPuzzleManifest();
  const today = getTodaysPuzzleNumber();
  return Response.json(
    listForDevice(locals.player.progress, { manifest, today }),
  );
};
