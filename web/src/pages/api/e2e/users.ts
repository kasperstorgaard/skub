import type { APIRoute } from "astro";

import { player } from "@/db/store.ts";
import type { SkillLevel } from "@/game/types.ts";
import { isE2eAuthorized } from "@/server/e2e-auth.ts";
import { readEnv } from "@/server/read-env.ts";

type SeedUser = {
  name: string;
  id?: string;
  skillLevel?: SkillLevel | null;
  theme?: string;
  email?: string;
  hardMode?: boolean;
};

/** Seeds a player: name, skill level, theme and hard mode. Returns `{ id, name, skillLevel }`. */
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
    skillLevel: body.skillLevel ?? null,
    theme: body.theme,
    email: body.email,
    hardMode: body.hardMode,
  });
  await stub.setName(body.name);

  const profile = await stub.getProfile();
  return Response.json({
    id,
    name: profile?.name ?? null,
    skillLevel: profile?.skillLevel ?? null,
  });
};
