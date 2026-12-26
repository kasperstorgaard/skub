import type { APIRoute } from "astro";

import { getReturnTo } from "@/lib/return-to.ts";
import {
  clearConsentCookie,
  generateTrackingId,
  setConsentCookie,
} from "@/server/cookies.ts";
import { readEnv } from "@/server/read-env.ts";

/** Records the banner's answer (accept, decline or reset) and sends the visitor back. */
export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const action = form.get("action");
  const { origin } = new URL(request.url);

  const out = new Headers({
    location: getReturnTo(request.headers.get("referer"), origin),
  });
  if (action === "reset") clearConsentCookie(out);
  else
    setConsentCookie(
      out,
      action === "accept" ? generateTrackingId() : "declined",
      readEnv().secure,
    );
  return new Response(null, { status: 303, headers: out });
};
