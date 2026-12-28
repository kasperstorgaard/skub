// Temporary: goes with the switch to skub.app, with pages/switch-check.ts.
import type { Identity } from "@/server/identity.ts";

/**
 * A new response with these headers alone, so no cookie is set or cleared: the
 * page runs on skub.app beside the old app. Errors are answered here too, as
 * the 500 page would set cookies.
 */
export async function answerSwitchCheck(
  run: () => Promise<Response>,
): Promise<Response> {
  const headers = {
    "cache-control": "no-store",
    "content-type": "text/plain; charset=utf-8",
    "x-robots-tag": "noindex",
  };
  try {
    const { body, status } = await run();
    return new Response(body, { status, headers });
  } catch (error) {
    console.error(error);
    const body = "The check didn't go through. Please reload to try again.\n";
    return new Response(body, { status: 500, headers });
  }
}

/** What the check found, one fact per line. */
export function describeSwitch({
  source,
  staleAuthSession,
  isLoggedIn,
  hasData,
  name,
  solved,
}: Pick<Identity, "source" | "staleAuthSession"> & {
  /** As a normal page decides it: the record has an email. */
  isLoggedIn: boolean;
  hasData: boolean;
  name?: string;
  solved: number;
}): string {
  // What this page is here to catch, so it wins over a login by `user_id`
  const isLoginLost =
    staleAuthSession || (source === "legacy-session" && !isLoggedIn);
  let login = isLoggedIn ? "yes" : "no";
  if (isLoginLost) login = "no, your old login was not recognised";

  const lines = [`Logged in: ${login}`];
  if (!hasData) lines.push("No saved data found");
  else {
    if (name) lines.push(`Name: ${name}`);
    lines.push(`Puzzles solved: ${solved}`);
  }
  return `${lines.join("\n")}\n`;
}
