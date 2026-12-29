/**
 * What the browser's PostHog needs, or null when it must not load: no key
 * (previews, dev), or no answer to the banner yet.
 * @param apiKey - the PostHog key, if the build has one
 * @param choice - the consent cookie: a tracking id, "declined", or undefined
 * @returns the key and the tracking id (null if declined)
 */
export function getClientTracking(
  apiKey: string | undefined,
  choice: string | undefined,
): { apiKey: string; trackingId: string | null } | null {
  if (!apiKey || !choice) return null;
  return { apiKey, trackingId: choice === "declined" ? null : choice };
}
