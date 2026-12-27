// The offline page: the dialog, and on to where the player was heading once a request gets through.
import { watchLeave } from "@/lib/leave.ts";
import { readDevice } from "@/lib/next-puzzle.ts";
import { getOfflineTarget, OFFLINE_PAGE } from "@/lib/offline.ts";
import { showOfflineDialog } from "@/lib/show-offline-dialog.ts";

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

/** Whether there is a page of this site to close back to. */
function hasWayBack() {
  const back = new URLSearchParams(location.search).get("return");
  const from = back ?? document.referrer;
  return (
    history.length > 1 &&
    from.startsWith(`${location.origin}/`) &&
    // A reload can name the page itself
    from !== location.href
  );
}

export async function showStandIn() {
  const goOn = watchLeave();
  const target = getOfflineTarget(location.href);
  const canClose = hasWayBack();
  const { referrer } = document;
  // Here again after a way back: the next try waits for the next check
  const hasFailed = !!referrer && new URL(referrer).pathname === OFFLINE_PAGE;

  const listeners = new AbortController();
  const stop = () => {
    listeners.abort();
    clearInterval(timer);
  };
  const check = async () => {
    if (document.hidden || !(await isOnline())) return;
    // Another check, or Close, got there first
    if (listeners.signal.aborted) return;
    stop();
    goOn(target);
  };
  // After a hang nothing says the connection is back
  const timer = setInterval(check, PING_INTERVAL);
  addEventListener("online", check, listeners);
  // iOS may not fire `online`
  document.addEventListener("visibilitychange", check, listeners);

  const { dismiss } = showOfflineDialog(await readDevice());
  if (!canClose) dismiss.textContent = "Try again";
  dismiss.addEventListener("click", () => {
    if (!canClose) return location.reload();
    stop();
    // History, not an address: only that can bring a page back without a connection
    history.back();
  });
  if (!hasFailed) await check();
}
