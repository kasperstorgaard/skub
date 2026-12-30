import { waitUntil } from "cloudflare:workers";
import {
  cookieStoreFromHeader,
  getPostHogCookieName,
  parsePostHogCookie,
  PostHog,
} from "posthog-node";

import { getConsentCookie } from "@/server/cookies.ts";
import { getLocationProperties } from "@/server/location.ts";
import { getPageviewProperties } from "@/server/pageview.ts";
import { readEnv } from "@/server/read-env.ts";
import { getLinkedSessionId } from "@/server/session-link.ts";

/** PostHog's own cookie as the browser set it, whose session id ties an event to the replay. */
function readPostHogCookie(headers: Headers, apiKey: string) {
  const store = cookieStoreFromHeader(headers.get("cookie") ?? "");
  return parsePostHogCookie(
    store.get(getPostHogCookieName(apiKey))?.value ?? "",
  );
}

/** Runs `send` with a client, the visitor's id and the properties every event carries, flushed in `waitUntil`. No-op without the key. */
function sendInBackground(
  request: Request,
  send: (
    client: PostHog,
    ctx: { distinctId: string; common: Record<string, unknown> },
  ) => Promise<void>,
  consent?: string,
): void {
  try {
    const { posthogApiKey: apiKey, appEnvironment: environment } = readEnv();
    if (!apiKey) return;

    const choice = consent ?? getConsentCookie(request.headers);
    const accepted = !!choice && choice !== "declined";
    // Incoming requests carry the incoming fields; the type is the union with the outgoing ones
    const location = request.cf
      ? getLocationProperties(request.cf as IncomingRequestCfProperties)
      : {};
    const sessionId = getLinkedSessionId(
      accepted,
      readPostHogCookie(request.headers, apiKey),
      Date.now(),
    );
    const common = {
      environment,
      ...location,
      ...(sessionId ? { $session_id: sessionId } : {}),
      $process_person_profile: accepted,
      // Only accepted visitors have a person to carry it
      ...(accepted ? { $set: location } : {}),
    };
    const client = new PostHog(apiKey, { host: "https://eu.i.posthog.com" });
    const run = async () => {
      try {
        await send(client, {
          distinctId: accepted ? choice : crypto.randomUUID(),
          common,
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
    (client, { distinctId, common }) =>
      client.captureImmediate({
        distinctId,
        event,
        properties: {
          ...properties,
          ...common,
          $current_url: request.url,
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
  sendInBackground(request, (client, { distinctId, common }) =>
    client.captureImmediate({
      distinctId,
      event: "$pageview",
      properties: {
        ...getPageviewProperties(request),
        ...common,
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
  sendInBackground(request, (client, { distinctId, common }) =>
    client.captureExceptionImmediate(error, {
      distinctId,
      properties: {
        ...common,
        $current_url: request.url,
        status,
      },
    }),
  );
}
