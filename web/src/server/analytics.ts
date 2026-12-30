import { waitUntil } from "cloudflare:workers";
import { PostHog } from "posthog-node";

import { getConsentCookie } from "@/server/cookies.ts";
import { getPageviewProperties } from "@/server/pageview.ts";
import { readEnv } from "@/server/read-env.ts";

/** Runs `send` with a client and the visitor's id, flushed in `waitUntil`. No-op without the key. */
function sendInBackground(
  request: Request,
  send: (
    client: PostHog,
    ctx: { distinctId: string; accepted: boolean; environment: string },
  ) => Promise<void>,
  consent?: string,
): void {
  try {
    const { posthogApiKey: apiKey, appEnvironment: environment } = readEnv();
    if (!apiKey) return;

    const choice = consent ?? getConsentCookie(request.headers);
    const accepted = !!choice && choice !== "declined";
    const client = new PostHog(apiKey, { host: "https://eu.i.posthog.com" });
    const run = async () => {
      try {
        await send(client, {
          distinctId: accepted ? choice : crypto.randomUUID(),
          accepted,
          environment,
        });
      } catch {
        // Analytics never fails a request.
      }
    };
    waitUntil(run());
  } catch {
    // Setup failing (env, cookies) never fails a request either.
  }
}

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
  sendInBackground(
    request,
    (client, { distinctId, accepted, environment }) =>
      client.captureImmediate({
        distinctId,
        event,
        properties: {
          ...properties,
          environment,
          $current_url: request.url,
          $process_person_profile: accepted,
        },
      }),
    consent,
  );
}

/**
 * Sends a server-side `$pageview` for a page render, same id and flush rules as `track`.
 * @param request - the page request; the visitor's headers and URL are the event
 */
export function trackPageview(request: Request): void {
  sendInBackground(request, (client, { distinctId, accepted, environment }) =>
    client.captureImmediate({
      distinctId,
      event: "$pageview",
      properties: {
        ...getPageviewProperties(request),
        environment,
        $process_person_profile: accepted,
      },
    }),
  );
}

/**
 * Sends an `$exception` for a crashed page, same id and flush rules as `track`.
 * @param request - the request that crashed; its URL is `$current_url`
 */
export function trackException(
  request: Request,
  error: unknown,
  status: number,
): void {
  sendInBackground(request, (client, { distinctId, accepted, environment }) =>
    client.captureExceptionImmediate(error, {
      distinctId,
      properties: {
        environment,
        $current_url: request.url,
        status,
        $process_person_profile: accepted,
      },
    }),
  );
}
