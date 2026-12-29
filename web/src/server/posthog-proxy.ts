const API_HOST = "eu.i.posthog.com";
const ASSET_HOST = "eu-assets.i.posthog.com";
const PREFIX = "/ph/";

/** Where a request for our own `/ph/*` goes at PostHog, or undefined when it is not one. */
export function getPosthogTarget(url: Pick<URL, "pathname" | "search">) {
  if (!url.pathname.startsWith(PREFIX)) return undefined;
  const path = url.pathname.slice(PREFIX.length);
  const isAsset = path.startsWith("static/") || path.startsWith("array/");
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
