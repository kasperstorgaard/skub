import type { ServerEnv } from "#/server/env.ts";

/** The reset runs only on previews, for a caller holding the e2e secret. */
export function canReset(
  env: Pick<ServerEnv, "appEnvironment" | "e2eSecret">,
  header: string | null,
): boolean {
  if (env.appEnvironment !== "preview") return false;
  if (!env.e2eSecret) return false;
  return header === env.e2eSecret;
}
