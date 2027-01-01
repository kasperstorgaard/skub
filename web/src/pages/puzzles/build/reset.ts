import type { APIRoute } from "astro";

import { player as playerStore } from "@/db/store.ts";

/** Empties the draft and opens the editor on a blank board. POST only: see `/auth/logout`. */
export const POST: APIRoute = async ({ locals, redirect }) => {
  await playerStore(locals.player.id).patchProfile({ draft: null });
  return redirect("/puzzles/build", 303);
};
