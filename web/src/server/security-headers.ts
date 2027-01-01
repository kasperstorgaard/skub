// Inline scripts that can't carry the nonce. One that changes, on an Astro
// upgrade too, is blocked until its hash here follows.
const SCRIPT_HASHES = [
  // components/inert-until-hydrated.tsx
  "'sha256-HF41JsWsAOTRNQd1gvSKXz6UYjuUipZYVVEhGRQRmjI='",
  // Astro's <astro-island> element
  "'sha256-xKBggZ2csD5Lp4tQr9izOLUTCZc1Nf4gged/rUHQ2+Y='",
  // Astro's client:load directive
  "'sha256-1BvDVWLr3QCC20uHhUDi27eDFVJpk1uMQJGIWKUks2I='",
];

const PERMISSIONS = [
  "accelerometer",
  "camera",
  "geolocation",
  "gyroscope",
  "magnetometer",
  "microphone",
  "payment",
  "usb",
]
  .map((feature) => `${feature}=()`)
  .join(", ");

/** No `form-action`: browsers apply it to redirects too, and login's form ends at Auth0. */
function buildPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${SCRIPT_HASHES.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    // PostHog's session recorder compresses in a blob: worker
    "worker-src 'self' blob:",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * The security headers of a response the middleware answers.
 * @param response.isHtml - a page gets the page policies, anything else only `nosniff`
 * @param response.secure - false in development, which gets no HSTS and no CSP (Vite's own scripts)
 * @param response.nonce - the one on the page's inline scripts
 */
export function buildSecurityHeaders({
  isHtml,
  secure,
  nonce,
}: {
  isHtml: boolean;
  secure: boolean;
  nonce: string;
}): Record<string, string> {
  const always = { "x-content-type-options": "nosniff" };
  if (!isHtml) return always;

  const page = {
    ...always,
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-frame-options": "DENY",
    "permissions-policy": PERMISSIONS,
  };
  if (!secure) return page;

  return {
    ...page,
    "strict-transport-security": "max-age=31536000; includeSubDomains",
    "content-security-policy": buildPolicy(nonce),
  };
}
