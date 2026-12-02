// oxlint-disable-next-line import/no-unassigned-import -- workerd has no Temporal; game/ needs it at load
import "temporal-polyfill/global";
import { handle } from "@astrojs/cloudflare/handler";

export {
  FeedbackDO,
  HighscoreDO,
  LegacySessionDO,
  PlayerDO,
  PuzzleDO,
  RegistryDO,
  SubDO,
} from "#/db/objects.ts";

export default {
  fetch: (request, env, ctx) => handle(request, env, ctx),
} satisfies ExportedHandler<Env>;
