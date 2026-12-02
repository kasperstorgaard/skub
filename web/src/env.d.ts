/// <reference types="astro/client" />
/// <reference types="@astrojs/cloudflare/types.d.ts" />

// Worker bindings, as declared in cloudflare.config.ts.
declare namespace Cloudflare {
  // Types `Cloudflare.Exports` (what `exports` from cloudflare:workers returns); keep in step with `exports` in cloudflare.config.ts.
  interface GlobalProps {
    mainModule: typeof import("./worker.ts");
    durableNamespaces:
      | "FeedbackDO"
      | "HighscoreDO"
      | "LegacySessionDO"
      | "PlayerDO"
      | "PuzzleDO"
      | "RegistryDO"
      | "SubDO";
  }

  interface Env {
    /** "preview" on `cf previews deploy`, "production" on `cf deploy`. */
    APP_ENV: "preview" | "production";
    /** Worker secret, the same value as the Deno app. */
    COOKIE_SIGNING_KEY: string;
  }
}

type Env = Cloudflare.Env;
