// oxlint-disable-next-line import/no-unassigned-import -- workerd has no Temporal; game/ needs it at load
import "temporal-polyfill/global";
import { handle } from "@astrojs/cloudflare/handler";

import { warmNextDaily } from "@/db/warm-next-daily.ts";

export {
  AuthDO,
  FeedbackDO,
  HighscoreDO,
  PlayerDO,
  PuzzleDO,
  RegistryDO,
} from "@/db/objects.ts";

export default {
  fetch: (request, env, ctx) => handle(request, env, ctx),
  scheduled: (_controller, _env, ctx) => {
    ctx.waitUntil(
      warmNextDaily().catch((error) =>
        console.error("warmNextDaily failed", error),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
