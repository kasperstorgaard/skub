/// <reference lib="webworker" />
// oxlint-disable-next-line unicorn/require-module-specifiers -- a module, so `self` can be redeclared
export {};

// Inlined by integrations/service-worker.ts
declare const SW_MANIFEST: { version: string; assets: string[] };
declare const self: ServiceWorkerGlobalScope;

const { version, assets } = SW_MANIFEST;
// One cache per build: a new worker drops the previous build's
const CACHE = `skub-${version}`;
const OFFLINE_HOME = "/?offline";
// Holds the id of the last write offline Home may not show yet
const STALE = "/__stale";

self.addEventListener("install", (event) => {
  event.waitUntil(install());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (origin !== location.origin) return;
  // Writes end in a navigation, so the copy is refreshed on the next page
  if (request.method !== "GET" || pathname.startsWith("/auth/")) {
    event.waitUntil(markStale());
  }
  if (request.mode === "navigate") {
    event.respondWith(page(event));
  } else if (pathname.startsWith("/_astro/")) {
    event.respondWith(asset(request));
  }
});

async function install() {
  const cache = await caches.open(CACHE);
  await cache.addAll(assets);
  await storeOfflineHome(cache);
  await self.skipWaiting();
}

async function activate() {
  const names = await caches.keys();
  await Promise.all(
    names.filter((name) => name !== CACHE).map((name) => caches.delete(name)),
  );
  // The request goes out while the worker starts
  await self.registration.navigationPreload.enable();
  await self.clients.claim();
}

/** The network, redirects untouched; offline Home when it can't be reached. */
async function page(event: FetchEvent) {
  const { request } = event;
  try {
    const preloaded: Response | undefined = await event.preloadResponse;
    const response = preloaded ?? (await fetch(request));
    if (request.method === "GET" && response.ok) {
      event.waitUntil(refresh(getDay(response)));
    }
    return response;
  } catch {
    // A form's way back is the page it was on, not the URL it posted to
    if (request.method !== "GET") {
      const back = encodeURIComponent(request.referrer);
      return Response.redirect(`${OFFLINE_HOME}&return=${back}`, 303);
    }
    const cache = await caches.open(CACHE);
    return (await cache.match(OFFLINE_HOME)) ?? Response.error();
  }
}

// Workerd sends Vary: Origin, and module scripts carry an Origin precaching didn't
async function asset(request: Request) {
  const cached = await caches.match(request, { ignoreVary: true });
  return cached ?? fetch(request);
}

async function markStale() {
  const cache = await caches.open(CACHE);
  await cache.put(STALE, new Response(crypto.randomUUID()));
}

async function readStale(cache: Cache) {
  const marker = await cache.match(STALE);
  return marker?.text();
}

/** The UTC day of a response's `Date` header: "Sat, 26 Dec 2026". */
function getDay(response: Response) {
  return response.headers.get("date")?.slice(0, 16);
}

/** Fetches offline Home again after a write, or when the copy is from another day. */
async function refresh(today: string | undefined) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(OFFLINE_HOME);
  const stale = await readStale(cache);
  if (!stale && cached && getDay(cached) === today) return;

  await storeOfflineHome(cache);
  // A write made meanwhile left its own id: that one stays
  if (stale && (await readStale(cache)) === stale) await cache.delete(STALE);
}

async function storeOfflineHome(cache: Cache) {
  const response = await fetch(OFFLINE_HOME);
  // A redirected response can't answer a navigation
  if (!response.ok || response.redirected) {
    throw new Error(`Offline Home: ${response.status}`);
  }
  // After a deploy the page can link assets this worker didn't precache
  const html = await response.clone().text();
  const linked = new Set(html.match(/\/_astro\/[\w.-]+/g));
  await cache.addAll([...linked].filter((path) => !assets.includes(path)));
  await cache.put(OFFLINE_HOME, response);
}
