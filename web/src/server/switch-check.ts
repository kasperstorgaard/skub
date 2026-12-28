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

const RECOGNISED = {
  "legacy-session": "You're logged in, through your old login cookie.",
  "legacy-user":
    "You're recognised without a login, through your old user_id cookie.",
  session:
    "You're known by this new app's own cookie, not an old one, so this says nothing about the switch.",
  new: "You're not recognised.",
};

/** What the check found, in plain words. */
export function describeSwitch({
  source,
  staleAuthSession,
  hasData,
  name,
  solved,
}: Pick<Identity, "source" | "staleAuthSession"> & {
  hasData: boolean;
  name?: string;
  solved: number;
}): string {
  const lines = ["Skub switch check (a temporary page)", ""];
  if (staleAuthSession) {
    lines.push(
      "Your old login cookie was sent but not recognised. This is the failure this page is here to catch.",
    );
  }
  lines.push(RECOGNISED[source]);

  if (source === "new") {
    if (!staleAuthSession) lines.push("No old cookie came with this visit.");
  } else if (!hasData) {
    lines.push("No saved data was found for you here.");
  } else {
    if (name) lines.push(`Name: ${name}`);
    lines.push(`Puzzles solved: ${solved}`);
  }
  return `${lines.join("\n")}\n`;
}
