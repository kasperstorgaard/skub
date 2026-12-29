// oxlint-disable-next-line import/no-unassigned-import -- workerd has no Temporal; game/ needs it at load
import "temporal-polyfill/global";
import { handle } from "@astrojs/cloudflare/handler";

import { warmNextDaily } from "@/db/warm-next-daily.ts";
import { getPosthogHeaders, getPosthogTarget } from "@/server/posthog-proxy.ts";

export {
  AuthDO,
  FeedbackDO,
  HighscoreDO,
  PlayerDO,
  PuzzleDO,
  RegistryDO,
} from "@/db/objects.ts";

export default {
  fetch: (request, env, ctx) => {
    // Before Astro: analytics must not run the player middleware
    const target = getPosthogTarget(new URL(request.url));
    if (target === undefined) return handle(request, env, ctx);
    return fetch(target, {
      method: request.method,
      headers: getPosthogHeaders(request.headers),
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: request.redirect,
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
