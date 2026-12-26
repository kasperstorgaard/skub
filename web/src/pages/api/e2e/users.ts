import type { APIRoute } from "astro";

import { player } from "@/db/store.ts";
import { isE2eAuthorized } from "@/server/e2e-auth.ts";
import { readEnv } from "@/server/read-env.ts";

type SeedUser = {
  name: string;
  id?: string;
  theme?: string;
  email?: string;
  hardMode?: boolean;
  tutorialDone?: boolean;
};

/** Seeds a player: name, theme, hard mode and tutorial done. Returns `{ id, name }`. */
export const POST: APIRoute = async ({ request }) => {
  if (!isE2eAuthorized(readEnv().e2eSecret, request)) {
    return new Response("Forbidden", { status: 403 });
  }

  let body: SeedUser;
  try {
    body = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (!body.name) return new Response("Missing name", { status: 400 });

  // A UUID is reached by name, like an imported Deno player.
  const id = body.id ?? crypto.randomUUID();
  const stub = player(id);
  await stub.patchProfile({
    theme: body.theme,
    email: body.email,
    hardMode: body.hardMode,
    tutorialDone: body.tutorialDone,
  });
  await stub.setName(body.name);

  const profile = await stub.getProfile();
  return Response.json({ id, name: profile?.name ?? null });
};
