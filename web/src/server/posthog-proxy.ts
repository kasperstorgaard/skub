const API_HOST = "eu.i.posthog.com";
const ASSET_HOST = "eu-assets.i.posthog.com";
const PREFIX = "/ph/";

// Only what posthog-js asks for: a newer version or setting that uses another path gets a 404
// until it is added here. No `flags/`: feature flags are off. No `%` or `..` either, which
// PostHog might decode into another path
const STATIC_PATH =
  /^static\/(?:\d+\.\d+\.\d+\/)?[\w-]+(?:\.[\w-]+)*\.js(?:\.map)?$/;
const API_PATHS = new Set(["e/", "i/v0/e/", "s/"]);

/**
 * Where a request for our own `/ph/*` goes at PostHog: undefined when it is not one,
 * null when the proxy doesn't serve the path.
 *
 * @param apiKey - our project's key; the only one whose `array/` files are served
 */
export function getPosthogTarget(
  url: Pick<URL, "pathname" | "search">,
  apiKey: string | undefined,
) {
  if (!url.pathname.startsWith(PREFIX)) return undefined;
  const path = url.pathname.slice(PREFIX.length);
  const isAsset =
    STATIC_PATH.test(path) ||
    (Boolean(apiKey) &&
      (path === `array/${apiKey}/config.js` ||
        path === `array/${apiKey}/config`));
  if (!isAsset && !API_PATHS.has(path)) return null;
  return `https://${isAsset ? ASSET_HOST : API_HOST}/${path}${url.search}`;
}

/** The headers PostHog gets: no host or cookies, the visitor's address, and only its own keys as credentials. */
export function getPosthogHeaders(headers: Headers) {
  const result = new Headers(headers);
  result.delete("host");
  result.delete("cookie");
  if (!/^Bearer ph[csx]_/.test(result.get("authorization") ?? "")) {
    result.delete("authorization");
  }
  const ip = headers.get("cf-connecting-ip");
  if (ip === null) result.delete("x-forwarded-for");
  else result.set("x-forwarded-for", ip);
  return result;
}

/** PostHog's answer as served from our origin: no cookies or redirects, never run as a page of ours. */
export function getPosthogResponseHeaders(headers: Headers) {
  const result = new Headers(headers);
  result.delete("set-cookie");
  result.delete("location");
  result.set("x-content-type-options", "nosniff");
  // Applies to documents and workers only, so scripts loaded by a page still run
  result.set("content-security-policy", "sandbox; default-src 'none'");
  return result;
}
