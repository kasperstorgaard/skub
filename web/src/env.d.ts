/// <reference types="astro/client" />
/// <reference types="@astrojs/cloudflare/types.d.ts" />

// Worker bindings, as declared in cloudflare.config.ts.
declare namespace Cloudflare {
  interface Env {
    /** "preview" on `cf previews deploy`, "production" on `cf deploy`. */
    APP_ENV: "preview" | "production";
    /** Worker secret, the same value as the Deno app. */
    COOKIE_SIGNING_KEY: string;
  }
}

type Env = Cloudflare.Env;
