import { HttpError } from "fresh";

import { define } from "#/core.ts";
import { isReadOnly } from "#/lib/env.ts";
import { isWriteRefused, READ_ONLY_MESSAGE } from "#/lib/read-only.ts";

/**
 * Refuses writes with a 503 while `READ_ONLY` is on: JSON for fetches, the
 * error page for form posts. Runs after tracking, auth and user so the page has state.
 */
export const readOnly = define.middleware((ctx) => {
  const { req, url } = ctx;
  if (!isWriteRefused(req.method, url.pathname, isReadOnly)) return ctx.next();

  const wantsJson = req.headers.get("accept")?.includes("application/json") ||
    req.headers.get("content-type")?.includes("application/json");
  if (wantsJson) {
    return Response.json({ error: READ_ONLY_MESSAGE }, { status: 503 });
  }

  throw new HttpError(503, READ_ONLY_MESSAGE);
});
