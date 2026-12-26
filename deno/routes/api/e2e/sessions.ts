import { define } from "#/core.ts";
import { setAuthSession } from "#/db/auth.ts";
import { isAuthorized } from "#/routes/api/e2e/_auth.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!isAuthorized(ctx.req)) {
      return new Response("Forbidden", { status: 403 });
    }

    let body: { userId: string };
    try {
      body = await ctx.req.json();
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    if (!body.userId) return new Response("Missing userId", { status: 400 });

    const sessionId = crypto.randomUUID();
    await setAuthSession(sessionId, {
      sub: `e2e|${body.userId}`,
      userId: body.userId,
    });

    return Response.json({ sessionId });
  },
});
