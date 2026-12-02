import type { APIRoute } from "astro";

import { resetStore } from "#/db/reset.ts";
import * as store from "#/db/store.ts";
import { canReset } from "#/server/e2e-reset-auth.ts";
import { getCorpusSlugs } from "#/server/puzzles.ts";
import { readEnv } from "#/server/read-env.ts";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const env = readEnv();
  if (!canReset(env, request.headers.get("x-e2e-secret"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const result = await resetStore(store, await getCorpusSlugs());
  return Response.json({ environment: env.appEnvironment, ...result });
};
