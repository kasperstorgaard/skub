// Offline Home's links: what the device can't open is off until it is back online. Browser only.
import { readDevicePuzzles } from "@/lib/next-puzzle.ts";
import {
  canOpenOffline,
  getOfflineTarget,
  getPuzzleSlug,
} from "@/lib/offline.ts";

// Not the service worker's, so only the network answers it
const PING = "/favicon-light.svg";

export async function showOfflineHome(status: HTMLElement) {
  const { saved, waiting } = await readDevicePuzzles();

  const list = document.getElementById("on-device")!;
  for (const link of list.querySelectorAll("a")) {
    const isWaiting = waiting.includes(getPuzzleSlug(link.pathname));
    if (isWaiting || !canOpenOffline(link.pathname, saved)) {
      link.closest("li")!.remove();
    }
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

  addEventListener("online", () => showOnline(status));
  // iOS may not fire `online`
  addEventListener("visibilitychange", () => showOnline(status));
  await showOnline(status);
}

/** Turns the links back on once a request gets through; `onLine` alone lies in tunnels. */
async function showOnline(status: HTMLElement) {
  try {
    const { ok } = await fetch(PING, { cache: "no-store" });
    if (!ok) return;
  } catch {
    return;
  }

  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "a[data-href]",
  )) {
    link.setAttribute("href", link.dataset.href!);
    link.removeAttribute("role");
    link.removeAttribute("aria-disabled");
  }

  status.textContent = "You're back online. ";
  const target = getOfflineTarget(location.href);
  const back = document.createElement("a");
  back.href = target ?? "/puzzles";
  back.textContent = target ? "Continue where you were going" : "All puzzles";
  status.appendChild(back);
}
