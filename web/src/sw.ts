/// <reference lib="webworker" />
import { getCacheName, getUnusedCaches } from "@/lib/builds.ts";
import {
  AHEAD_HEADER,
  canLoadAhead,
  DEVICE_LIST,
  getOfflineTarget,
  getPuzzleFileHref,
  getPuzzleSlug,
  HOME_COPY,
  OFFLINE_PAGE,
  OFFLINE_PUZZLE,
  PUZZLE_CACHE,
} from "@/lib/offline.ts";
import { savePuzzle } from "@/lib/save-puzzle.ts";

// Inlined by integrations/service-worker.ts
declare const SW_MANIFEST: { version: string; assets: string[] };
declare const self: ServiceWorkerGlobalScope;

const { version, assets } = SW_MANIFEST;
// One cache per build, kept while a tab runs on it
const CACHE = getCacheName(version);
// The cache of the build each tab runs on, by client id
const TABS = "skub-tabs";
// The player's and the build's pages, standing in for those out of reach
const DOCUMENTS = [HOME_COPY, OFFLINE_PAGE, OFFLINE_PUZZLE];
// Tunnels hang rather than fail: past this, in ms, a page is out of reach
const PAGE_TIMEOUT = 3000;
// Holds the id of the last write those may not show yet
const STALE = "/__stale";
// How long, in ms, a page loaded ahead may answer its link
const AHEAD_TIMEOUT = 5000;

type Ahead = {
  url: string;
  since: number;
  loading: Promise<Response>;
  controller: AbortController;
};

/** The page of the last link hovered or pressed, on its way before it is followed. */
let ahead: Ahead | undefined;

self.addEventListener("install", (event) => {
  event.waitUntil(install());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});

// A page hands over today's puzzles, or the link about to be followed
self.addEventListener("message", (event) => {
  const { data } = event;
  event.waitUntil(typeof data === "string" ? loadAhead(data) : save(data));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (origin !== location.origin) return;
  // Analytics is no write: it must not drop the page ahead or mark pages stale
  if (pathname.startsWith("/ph/")) return;
  // Writes end in a navigation, so the copy is refreshed on the next page
  if (request.method !== "GET" || pathname.startsWith("/auth/")) {
    dropAhead();
    event.waitUntil(markStale());
  }
  if (request.mode === "navigate") {
    event.respondWith(page(event));
  } else if (pathname.startsWith("/_astro/")) {
    event.respondWith(cacheFirst(request));
  } else if (pathname.startsWith(getPuzzleFileHref(""))) {
    // This name only: a dropped one may outlast activate
    event.respondWith(cacheFirst(request, PUZZLE_CACHE));
  }
});

async function install() {
  const cache = await caches.open(CACHE);
  await cache.addAll(assets);
  await storeDocuments(cache);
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
  const kept = [CACHE, TABS, PUZZLE_CACHE];
  const unused = getUnusedCaches(await caches.keys(), kept, used);
  await Promise.all(unused.map((name) => caches.delete(name)));
}

/** Notes the build of the tab a page is for. */
async function note(tab: string, response: Response) {
  const build = response.headers.get("x-build");
  if (!tab || !build) return;
  const notes = await caches.open(TABS);
  await notes.put(`/__tab/${tab}`, new Response(getCacheName(build)));
}

/** Saves the listed puzzles it lacks. */
async function save(slugs: string[]) {
  try {
    for (const slug of slugs) {
      // oxlint-disable-next-line no-await-in-loop -- one at a time, to leave the connection to the page
      await savePuzzle(slug);
    }
  } catch {
    // The next page hands the list over again
  }
}

/** Home's copy for Home, the offline puzzle page for a saved puzzle's URL, else the offline page. */
async function standIn(url: string) {
  const { pathname } = new URL(url);
  const slug = getPuzzleSlug(pathname);
  const puzzles = await caches.open(PUZZLE_CACHE);
  const isSaved = slug && (await puzzles.match(getPuzzleFileHref(slug)));
  const cache = await caches.open(CACHE);
  if (pathname === "/") return cache.match(HOME_COPY);
  return cache.match(isSaved ? OFFLINE_PUZZLE : OFFLINE_PAGE);
}

async function loadAhead(url: string) {
  if (!canLoadAhead(new URL(url).pathname) || isAhead(url)) return;
  dropAhead();
  const controller = new AbortController();
  const loading = fetchAhead(url, controller.signal);
  ahead = { url, since: Date.now(), loading, controller };
  // A failure is the navigation's to handle
  await loading.catch(() => {});
}

/** Rejects unless the answer can stand in for the navigation's own. */
async function fetchAhead(url: string, signal: AbortSignal) {
  // Redirects are the browser's to follow, as in a navigation. Out of the HTTP
  // cache: the navigation's own request would wait there until this one answers
  const response = await fetch(url, {
    cache: "no-store",
    headers: { [AHEAD_HEADER]: "1" },
    redirect: "manual",
    signal,
  });
  if (response.ok || response.type === "opaqueredirect") return response;
  throw new Error(`${url}: ${response.status}`);
}

function isAhead(url: string) {
  return ahead?.url === url && Date.now() - ahead.since < AHEAD_TIMEOUT;
}

/** Cancelled too: a late answer's cookies could undo a write's. */
function dropAhead() {
  ahead?.controller.abort();
  ahead = undefined;
}

/** The network's answer, already on its way with navigation preload. */
async function loadNow({ request, preloadResponse }: FetchEvent) {
  const preloaded: Response | undefined = await preloadResponse;
  return preloaded ?? fetch(request);
}

/** The page loaded ahead for this request, to be used once. */
function takeAhead({ method, url }: Request) {
  if (method !== "GET" || !isAhead(url)) return;
  const taken = ahead;
  ahead = undefined;
  return taken;
}

/** Cancels the request made ahead unless its answer is the one given. */
async function dropUnused(
  { loading, controller }: Ahead,
  answered: Promise<Response>,
) {
  let early: Response | undefined;
  // A failure is the race's to handle
  loading.then(
    (response) => (early = response),
    () => {},
  );
  try {
    if ((await answered) === early) return;
  } catch {
    // Neither answered in time
  }
  controller.abort();
}

/** A page left with `leave()`: it is still there meanwhile, so a slow connection may take its time. */
function isSecondTry({ url, referrer, cache }: Request) {
  // A reload, which keeps the referrer
  if (cache === "no-cache") return false;
  if (!referrer || new URL(referrer).pathname !== OFFLINE_PAGE) return false;
  const { pathname, search } = new URL(url);
  return getOfflineTarget(referrer) === pathname + search;
}

/** Rejects when a page hangs. Not for writes and `/auth/`: the server may be halfway through. */
function limit(request: Request, loading: Promise<Response>) {
  const { method, url } = request;
  const isAuth = new URL(url).pathname.startsWith("/auth/");
  if (method !== "GET" || isAuth || isSecondTry(request)) return loading;

  const timeout = new Promise<never>((_, reject) =>
    setTimeout(reject, PAGE_TIMEOUT),
  );
  return Promise.race([loading, timeout]);
}

/** The network, redirects untouched; a stored page when it can't be reached. */
async function page(event: FetchEvent) {
  const { request } = event;
  const early = takeAhead(request);
  const own = loadNow(event);
  // Whichever is here first
  const loading = early ? Promise.any([early.loading, own]) : own;
  const answered = limit(request, loading);
  if (early) {
    event.waitUntil(dropUnused(early, answered));
    // Only its own answer notes that the page was seen, in a cookie
    event.waitUntil(limit(request, own).catch(() => {}));
  }
  // Not `loading`: waiting on a hung request keeps it, and a next one for the
  // same page waits behind it. Given up on, the browser cancels it
  event.waitUntil(refreshAfter(request, answered));
  try {
    const response = await answered;
    event.waitUntil(note(event.resultingClientId, response));
    return response;
  } catch {
    // A form's way back is the page it was on, not the URL it posted to
    if (request.method !== "GET") {
      const back = encodeURIComponent(request.referrer);
      return Response.redirect(`${OFFLINE_PAGE}?return=${back}`, 303);
    }
    const cached = await standIn(request.url);
    if (!cached) return loading;
    event.waitUntil(note(event.resultingClientId, cached));
    return cached;
  }
}

// Workerd sends Vary: Origin, and module scripts carry an Origin precaching didn't
async function cacheFirst(request: Request, cacheName?: string) {
  const options = { cacheName, ignoreVary: true };
  const cached = await caches.match(request, options);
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

/** Once a page has loaded. */
async function refreshAfter({ method }: Request, loading: Promise<Response>) {
  try {
    const response = await loading;
    if (method === "GET" && response.ok) await refresh(getDay(response));
  } catch {
    // The next page tries again
  }
}

/** Fetches the stored pages again after a write, or when a copy is from another day. */
async function refresh(today: string | undefined) {
  const cache = await caches.open(CACHE);
  const copies = await Promise.all(DOCUMENTS.map((path) => cache.match(path)));
  const stale = await readStale(cache);
  if (!stale && copies.every((copy) => copy && getDay(copy) === today)) return;

  await storeDocuments(cache);
  // A write made meanwhile left its own id: that one stays
  if (stale && (await readStale(cache)) === stale) await cache.delete(STALE);
}

async function storeDocuments(cache: Cache) {
  // First: the documents' dates say whether a refresh went through
  await storeList();
  await Promise.all(DOCUMENTS.map((path) => storeDocument(cache, path)));
}

/** The player's list goes with the puzzle files, whatever the build. */
async function storeList() {
  const cache = await caches.open(PUZZLE_CACHE);
  await cache.add(DEVICE_LIST);
}

async function storeDocument(cache: Cache, path: string) {
  const response = await fetch(path);
  // A redirected response can't answer a navigation
  if (!response.ok || response.redirected) {
    throw new Error(`${path}: ${response.status}`);
  }
  // Another build's page needs files this worker lacks; its own worker stores it
  if (response.headers.get("x-build") !== version) {
    throw new Error(`${path}: from another build`);
  }
  await cache.put(path, response);
}
