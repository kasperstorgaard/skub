import { AHEAD_HEADER, OFFLINE_PAGE, OFFLINE_PUZZLE } from "@/lib/offline.ts";

// Not pages a player was shown: the switch check and the authoring tool.
const UNCOUNTED_PREFIXES = ["/switch-check", "/candidates"];

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
];

/**
 * Whether a response is a page a player opened: a 200 HTML answer to a GET
 * navigation. Loaded-ahead pages and the service worker's stored copies are not.
 */
export function shouldCountPageview(
  request: Pick<Request, "method" | "url" | "headers">,
  response: Pick<Response, "status" | "headers">,
): boolean {
  if (request.method !== "GET" || response.status !== 200) return false;
  if (!response.headers.get("content-type")?.startsWith("text/html")) {
    return false;
  }
  if (request.headers.has(AHEAD_HEADER)) return false;
  // Absent for old browsers and scripts: those count
  const mode = request.headers.get("sec-fetch-mode");
  if (mode && mode !== "navigate") return false;
  if (request.headers.get("sec-purpose")?.startsWith("prefetch")) return false;

  const { pathname, searchParams } = new URL(request.url);
  if (pathname === OFFLINE_PAGE || pathname === OFFLINE_PUZZLE) return false;
  if (pathname === "/" && searchParams.has("offline")) return false;
  return !UNCOUNTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** The host of a `Referer` header, or undefined when it isn't a URL. */
function getReferringDomain(referrer: string): string | undefined {
  return URL.canParse(referrer) ? new URL(referrer).host : undefined;
}

/** The `$pageview` properties PostHog's web analytics reads, from the request alone. */
export function getPageviewProperties(
  request: Pick<Request, "url" | "headers">,
): Record<string, string> {
  const url = new URL(request.url);
  const referrer = request.headers.get("referer");
  const userAgent = request.headers.get("user-agent");
  const utm = UTM_KEYS.flatMap((key) => {
    const value = url.searchParams.get(key);
    return value ? [[key, value] as const] : [];
  });

  return {
    $current_url: request.url,
    $host: url.host,
    $pathname: url.pathname,
    $referrer: referrer || "$direct",
    $referring_domain: (referrer && getReferringDomain(referrer)) || "$direct",
    ...(userAgent ? { $raw_user_agent: userAgent } : {}),
    ...Object.fromEntries(utm),
  };
}
