import { handle } from "@astrojs/cloudflare/handler";

export default {
  fetch: (request, env, ctx) => handle(request, env, ctx),
} satisfies ExportedHandler<Env>;
