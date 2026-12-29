import { HttpError } from "fresh";

import { define } from "#/core.ts";

const REMOVING_WORKER = `
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Caches only: solves waiting in IndexedDB stay for the new app to send
    await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: "window" });
    tabs.forEach((tab) => tab.navigate(tab.url));
  })());
});
`;

/**
 * Where the new app registers its service worker (`/sw.js`, scope `/`). While
 * `REMOVE_SW` is set to `1` it answers a worker that clears the caches,
 * unregisters itself and reloads the tabs. Otherwise a 404, as before.
 * Turned on for a rollback from the new app.
 */
export const handler = define.handlers({
  GET() {
    if (Deno.env.get("REMOVE_SW") !== "1") throw new HttpError(404);
    return new Response(REMOVING_WORKER, {
      headers: {
        "content-type": "text/javascript; charset=utf-8",
        "cache-control": "no-cache, max-age=0",
      },
    });
  },
});
