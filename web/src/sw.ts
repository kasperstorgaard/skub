/// <reference lib="webworker" />
import { getCacheName, getUnusedCaches } from "@/lib/builds.ts";

// Inlined by integrations/service-worker.ts
declare const SW_MANIFEST: { version: string; assets: string[] };
declare const self: ServiceWorkerGlobalScope;

const { version, assets } = SW_MANIFEST;
// One cache per build, kept while a tab runs on it
const CACHE = getCacheName(version);
// The cache of the build each tab runs on, by client id
const TABS = "skub-tabs";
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
  await prune();
  // The request goes out while the worker starts
  await self.registration.navigationPreload.enable();
  await self.clients.claim();
}

/** Drops the notes of closed tabs, and the builds no open tab runs on. */
async function prune() {
  const tabs = await self.clients.matchAll({ includeUncontrolled: true });
  const notes = await caches.open(TABS);
  const closed = (await notes.keys()).filter(
    ({ url }) => !tabs.some(({ id }) => url.endsWith(`/${id}`)),
  );
  await Promise.all(closed.map((request) => notes.delete(request)));

  const used = await Promise.all(
    tabs.map(async ({ id }) => (await notes.match(`/__tab/${id}`))?.text()),
  );
  const unused = getUnusedCaches(await caches.keys(), [CACHE, TABS], used);
  await Promise.all(unused.map((name) => caches.delete(name)));
}

/** Notes the build of the tab a page is for. */
async function note(tab: string, response: Response) {
  const build = response.headers.get("x-build");
  if (!tab || !build) return;
  const notes = await caches.open(TABS);
  await notes.put(`/__tab/${tab}`, new Response(getCacheName(build)));
}

/** The network, redirects untouched; offline Home when it can't be reached. */
async function page(event: FetchEvent) {
  const { request } = event;
  try {
    const preloaded: Response | undefined = await event.preloadResponse;
    const response = preloaded ?? (await fetch(request));
    event.waitUntil(note(event.resultingClientId, response));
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
    const cached = await cache.match(OFFLINE_HOME);
    if (!cached) return Response.error();
    event.waitUntil(note(event.resultingClientId, cached));
    return cached;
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
