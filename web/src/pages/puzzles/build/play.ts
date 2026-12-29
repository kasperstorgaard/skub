import type { APIRoute } from "astro";

import { player as playerStore } from "@/db/store.ts";
import { saveDraft } from "@/server/player.ts";

/** Saves the board as it stands, then plays it: autosave may still be pending. */
export const POST: APIRoute = async ({ request, locals, redirect }) => {
  await saveDraft(request, playerStore(locals.player.id));
  return redirect("/puzzles/preview", 303);
};
