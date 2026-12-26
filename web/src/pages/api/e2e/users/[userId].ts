import type { APIRoute } from "astro";

import { player } from "@/db/store.ts";
import { isE2eAuthorized } from "@/server/e2e-auth.ts";
import { readEnv } from "@/server/read-env.ts";

/** The stored profile, or 404 for a player never written. */
export const GET: APIRoute = async ({ params, request }) => {
  if (!isE2eAuthorized(readEnv().e2eSecret, request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const profile = await player(params.userId!).getProfile();
  if (!profile) return new Response(null, { status: 404 });
  return Response.json(profile);
};

/** Drops the player's record; the profile cookie then stands alone. */
export const DELETE: APIRoute = async ({ params, request }) => {
  if (!isE2eAuthorized(readEnv().e2eSecret, request)) {
    return new Response("Forbidden", { status: 403 });
  }

  await player(params.userId!).wipe();
  return new Response(null, { status: 204 });
};
