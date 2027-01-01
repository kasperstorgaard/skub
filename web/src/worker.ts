// oxlint-disable-next-line import/no-unassigned-import -- workerd has no Temporal; game/ needs it at load
import "temporal-polyfill/global";
import { handle } from "@astrojs/cloudflare/handler";

import { warmNextDaily } from "@/db/warm-next-daily.ts";
import {
  getPosthogHeaders,
  getPosthogResponseHeaders,
  getPosthogTarget,
} from "@/server/posthog-proxy.ts";

export {
  AuthDO,
  FeedbackDO,
  HighscoreDO,
  PlayerDO,
  PuzzleDO,
  RegistryDO,
} from "@/db/objects.ts";

export default {
  fetch: async (request, env, ctx) => {
    // Before Astro: analytics must not run the player middleware
    const target = getPosthogTarget(new URL(request.url), env.POSTHOG_API_KEY);
    if (target === undefined) return handle(request, env, ctx);
    if (target === null) return new Response(null, { status: 404 });
    const response = await fetch(target, {
      method: request.method,
      headers: getPosthogHeaders(request.headers),
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: getPosthogResponseHeaders(response.headers),
    });
  },
  scheduled: (_controller, _env, ctx) => {
    ctx.waitUntil(
      warmNextDaily().catch((error) =>
        console.error("warmNextDaily failed", error),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
