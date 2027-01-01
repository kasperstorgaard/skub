/// <reference types="astro/client" />
/// <reference types="@astrojs/cloudflare/types.d.ts" />

// Worker bindings, as declared in cloudflare.config.ts.
declare namespace Cloudflare {
  // Types `Cloudflare.Exports`; a new object class is exported in worker.ts and declared in cloudflare.config.ts.
  interface GlobalProps {
    mainModule: typeof import("./worker.ts");
    durableNamespaces: Exclude<keyof typeof import("./worker.ts"), "default">;
  }

  interface Env {
    /** "preview" on `cf previews deploy`, "production" on `cf deploy`. */
    APP_ENV: "preview" | "production";
    /** Worker secret, the same value as the Deno app. */
    COOKIE_SIGNING_KEY: string;
    /** Worker secret on previews only (the seeding endpoints); never bound in production. */
    E2E_SECRET?: string;
    /** Worker secret, set by hand while importing; not in cloudflare.config.ts, or a deploy without it fails. */
    IMPORT_SECRET?: string;
    /** Worker secrets: the Auth0 application the login flow uses. */
    AUTH0_DOMAIN: string;
    AUTH0_CLIENT_ID: string;
    AUTH0_CLIENT_SECRET: string;
    /** Worker secret, production only: Resend's API key; dev and previews send no email. */
    RESEND_API_KEY?: string;
    /** Worker secret, production only: where feedback is emailed. */
    SUBMISSIONS_EMAIL?: string;
    /** Build variable, previews and production: PostHog's public project key; unset, analytics is off. */
    POSTHOG_API_KEY?: string;
    /** Build variable, production only: how many players claim a path; unset, one. */
    PIONEER_PATH_LIMIT?: string;
  }
}

type Env = Cloudflare.Env;

/** New on every build, defined by integrations/service-worker.ts. */
declare const BUILD_VERSION: string;

declare namespace App {
  interface Locals {
    player: import("@/server/player.ts").Player;
    // How the cookies named the player, for /switch-check
    identity: import("@/server/identity.ts").Identity;
    // Today's puzzles, what "Play one more" picks from
    daySet: string[];
    // The Content-Security-Policy nonce of the page's own inline scripts
    cspNonce: string;
  }
}

declare module "virtual:authoring-bridge" {
  /** The dev server's local origin, which workerd fetches the authoring bridge from. */
  export const bridgeOrigin: string;
}
