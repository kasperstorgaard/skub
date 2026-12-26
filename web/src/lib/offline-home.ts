// Offline Home's links: what the device can't open is off until it is back online. Browser only.
import { readDevicePuzzles } from "@/lib/next-puzzle.ts";
import {
  canOpenOffline,
  getOfflineTarget,
  getPuzzleSlug,
} from "@/lib/offline.ts";
import { getSendingText } from "@/lib/outbox.ts";

// Not the service worker's, so only the network answers it
const PING = "/favicon-light.svg";
const PING_INTERVAL = 5000;
// More are listed once these are solved
const LIST_SIZE = 10;

export async function showOfflineHome(status: HTMLElement) {
  const { saved, waiting } = await readDevicePuzzles();
  const text = status.querySelector("span")!;
  if (waiting.length) text.append(` ${getSendingText(waiting.length)}`);

  const list = document.getElementById("on-device")!;
  for (const link of list.querySelectorAll("a")) {
    const isWaiting = waiting.includes(getPuzzleSlug(link.pathname));
    if (isWaiting || !canOpenOffline(link.pathname, saved)) {
      link.closest("li")!.remove();
    }
  }
  for (const item of [...list.querySelectorAll("li")].slice(LIST_SIZE)) {
    item.remove();
  }
  list.hidden = !list.querySelector("li");

  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (link.origin !== location.origin) continue;
    if (canOpenOffline(link.pathname, saved)) continue;
    link.dataset.href = link.getAttribute("href")!;
    link.removeAttribute("href");
    link.setAttribute("role", "link");
    link.setAttribute("aria-disabled", "true");
  }

  const listeners = new AbortController();
  const check = async () => {
    if (document.hidden || !(await isOnline())) return;
    // Another check got through first
    if (listeners.signal.aborted) return;
    listeners.abort();
    clearInterval(timer);
    showOnline(status);
  };
  // After a hang nothing says the connection is back
  const timer = setInterval(check, PING_INTERVAL);
  addEventListener("online", check, listeners);
  // iOS may not fire `online`
  document.addEventListener("visibilitychange", check, listeners);
  await check();
}

/** Whether a request gets through; `onLine` alone lies in tunnels. */
async function isOnline() {
  try {
    const { ok } = await fetch(PING, {
      cache: "no-store",
      signal: AbortSignal.timeout(PING_INTERVAL),
    });
    return ok;
  } catch {
    return false;
  }
}

function showOnline(status: HTMLElement) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "a[data-href]",
  )) {
    link.setAttribute("href", link.dataset.href!);
    link.removeAttribute("role");
    link.removeAttribute("aria-disabled");
  }

  const text = status.querySelector("span")!;
  text.textContent = "You're back online. ";
  const target = getOfflineTarget(location.href);
  const back = document.createElement("a");
  back.href = target ?? "/puzzles";
  back.textContent = target ? "Continue where you were going" : "All puzzles";
  if (target) back.addEventListener("click", (event) => goBack(event, target));
  text.appendChild(back);
  status.querySelector("svg")!.remove();
}

/** Leaves as offline Home, whatever address it stood in for: the worker then waits as long as it takes. */
function goBack(event: Event, target: string) {
  event.preventDefault();
  const from = `/?offline&return=${encodeURIComponent(target)}`;
  history.replaceState(null, "", from);
  location.replace(target);
}
