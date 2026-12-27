// For a page standing in: notices that requests get through again. Browser only.
import { OFFLINE_PAGE } from "@/lib/offline.ts";

// Not the service worker's, so only the network answers it
const PING = "/favicon-light.svg";
const PING_INTERVAL = 5000;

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

/**
 * Calls `onBack` once a request gets through, until it answers other than
 * false: tried now, on `online`, on return to the tab and every 5 s.
 */
export function watchConnection(onBack: () => unknown) {
  const listeners = new AbortController();
  let isChecking = false;

  const stop = () => {
    listeners.abort();
    clearInterval(timer);
  };
  const check = async () => {
    if (isChecking || document.hidden) return;
    isChecking = true;
    // Stopped while the request was out
    if ((await isOnline()) && !listeners.signal.aborted) {
      if ((await onBack()) !== false) stop();
    }
    isChecking = false;
  };
  // After a hang nothing says the connection is back
  const timer = setInterval(check, PING_INTERVAL);
  addEventListener("online", check, listeners);
  // iOS may not fire `online`
  document.addEventListener("visibilitychange", check, listeners);

  // Here again after a way back that failed: the next try waits for the next check
  const { referrer } = document;
  if (!referrer || new URL(referrer).pathname !== OFFLINE_PAGE) check();

  return { stop };
}
