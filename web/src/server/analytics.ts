import { waitUntil } from "cloudflare:workers";
import { PostHog } from "posthog-node";

import { getConsentCookie } from "@/server/cookies.ts";
import { readEnv } from "@/server/read-env.ts";

/**
 * Sends a server-side event, whatever the consent choice, flushed in `waitUntil`.
 * The id is the consent cookie's if accepted, else a fresh one. No-op without the key.
 * @param request - the request the event is about; its URL is `$current_url`
 * @param consent - the consent cookie value being set now, when the request's is stale
 */
// oxlint-disable-next-line eslint/max-params -- the optional consent override is the only way the consent event gets its new id
export function track(
  request: Request,
  event: string,
  properties: Record<string, unknown>,
  consent?: string,
): void {
  const { posthogApiKey: apiKey, appEnvironment: environment } = readEnv();
  if (!apiKey) return;

  const choice = consent ?? getConsentCookie(request.headers);
  const accepted = !!choice && choice !== "declined";
  const client = new PostHog(apiKey, { host: "https://eu.i.posthog.com" });
  const send = async () => {
    try {
      await client.captureImmediate({
        distinctId: accepted ? choice : crypto.randomUUID(),
        event,
        properties: {
          ...properties,
          environment,
          $current_url: request.url,
          $process_person_profile: accepted,
        },
      });
    } catch {
      // Analytics never fails a request.
    }
  };
  waitUntil(send());
}
