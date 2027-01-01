import type { APIRoute } from "astro";

import { getReturnTo } from "@/lib/return-to.ts";
import { setLaunchDismissedCookie } from "@/server/cookies.ts";
import { readEnv } from "@/server/read-env.ts";

/** Closes the launch banner for good and sends the visitor back. */
export const POST: APIRoute = ({ request }) => {
  const { origin } = new URL(request.url);
  const out = new Headers({
    location: getReturnTo(request.headers.get("referer"), origin),
  });
  setLaunchDismissedCookie(out, readEnv().secure);
  return new Response(null, { status: 303, headers: out });
};
