import type { APIRoute } from "astro";

import { player as playerStore } from "@/db/store.ts";
import { parsePuzzle } from "@/game/parser.ts";

/** Saves the board as it stands, then plays it: autosave may still be pending. */
export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const markdown = String((await request.formData()).get("markdown"));
  parsePuzzle(markdown, { validate: false });
  await playerStore(locals.player.id).patchProfile({ draft: markdown });
  return redirect("/puzzles/preview", 303);
};
