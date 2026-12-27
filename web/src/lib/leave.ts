// Pages that move on by themselves once back online. Browser only.
import { OFFLINE_PAGE } from "@/lib/offline.ts";

/** Leaves as the offline page, whatever the page: the worker then waits as long as it takes. */
export function leave(target: string) {
  const from = `${OFFLINE_PAGE}?return=${encodeURIComponent(target)}`;
  history.replaceState(null, "", from);
  location.replace(target);
}

/** A `leave` that does nothing once the player has taken a way on themselves; call it as the page is shown. */
export function watchLeave(): typeof leave {
  let isLeaving = false;
  document.addEventListener("click", ({ target, defaultPrevented }) => {
    // Answered in place, as by the offline dialog
    if (defaultPrevented) return;
    const element = target as Element;
    // A click outside a dialog lands on the dialog itself; some close on it
    if (element.closest("a[href]") || element.matches("dialog[data-closes]")) {
      isLeaving = true;
    }
  });
  return (target) => {
    if (!isLeaving) leave(target);
  };
}
