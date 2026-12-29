/**
 * Whether the app is running in a local development environment.
 * _note: not available in islands_
 */
export const isDev = !Deno.env.has("DENO_DEPLOYMENT_ID");

/**
 * Whether writes are refused (set `READ_ONLY=true` in the Deploy console).
 * _note: not available in islands_
 */
export const isReadOnly = Deno.env.get("READ_ONLY") === "true";
