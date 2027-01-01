// oxlint-disable skub/use-at-alias -- @/ maps only src/, and the integration lives in integrations/
import cloudflare from "@astrojs/cloudflare";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { authoring } from "./integrations/authoring.ts";
import { serviceWorker } from "./integrations/service-worker.ts";

const jsx = { runtime: "automatic", importSource: "preact" } as const;

// The adapter doesn't forward a top-level transform to the Worker environment,
// so both environments get it. Includes avoid a mid-request rediscovery, which
// loads a second Preact in dev.
const depScan = {
  include: [
    "preact",
    "preact/hooks",
    "preact/jsx-runtime",
    "preact/jsx-dev-runtime",
    "preact/devtools",
    "preact/debug",
  ],
  rolldownOptions: { transform: { jsx } },
};

export default defineConfig({
  output: "server",
  // Without these the adapter adds an IMAGES binding (image service) and a
  // SESSION KV namespace (Astro sessions), and deploys provision both. We use
  // neither: images are served as-is, and state lives in our own cookies.
  adapter: cloudflare({ imageService: "passthrough" }),
  session: false,
  integrations: [preact(), authoring(), serviceWorker()],
  vite: {
    plugins: [tailwindcss()],
    resolve: { dedupe: ["preact"] },
    // No page script is inlined: the Content-Security-Policy would block it
    build: {
      assetsInlineLimit: (path) =>
        path.includes("astro_type_script") ? false : undefined,
    },
    oxc: { jsx },
    optimizeDeps: depScan,
    environments: { ssr: { optimizeDeps: depScan } },
  },
});
