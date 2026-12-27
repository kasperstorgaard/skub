// Without a connection, what needs one is greyed, and opens a dialog over the page.
import { readDevice } from "@/lib/next-puzzle.ts";
import {
  HOME_COPY,
  needsConnection,
  needsConnectionToSend,
} from "@/lib/offline.ts";
import { showOfflineDialog } from "@/lib/show-offline-dialog.ts";

/** Opens the offline dialog, one at a time. */
function makeDialog(signal: AbortSignal) {
  let shown: HTMLDialogElement | undefined;

  const close = () => {
    // Closed first, so focus returns to what was tapped
    shown?.close();
    shown?.remove();
  };
  const open = async () => {
    // Read again: a solve may have been made since
    const device = await readDevice();
    if (signal.aborted) return;
    close();
    const { dialog, dismiss } = showOfflineDialog(device);
    dismiss.addEventListener("click", close);
    shown = dialog;
  };

  return { open, close };
}

/** Whether a click is one for the guard: the header's button, or a link that can't open. */
function isShutClick(
  event: MouseEvent,
  isShut: (link: HTMLAnchorElement) => boolean,
) {
  const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
  const isModified = metaKey || ctrlKey || shiftKey || altKey;
  // Prevented: the page has its own answer to this link
  if (event.defaultPrevented || button !== 0 || isModified) return false;
  const target = event.target as Element;
  if (target.closest("[data-offline-button]")) return true;
  const link = target.closest<HTMLAnchorElement>("a[href]");
  return !!link && isShut(link);
}

/** Whether a submit would leave for a write that can't be made. */
function isShutSubmit(event: SubmitEvent) {
  // Prevented: the form works offline
  if (event.defaultPrevented) return false;
  // Attributes: a button named "action" hides the property
  const form = event.target as HTMLFormElement;
  const method = form.getAttribute("method");
  const action = form.getAttribute("action");
  return needsConnectionToSend({ method, action }, location.href);
}

function greyLinks(isShut: (link: HTMLAnchorElement) => boolean) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    link.toggleAttribute("data-needs-connection", isShut(link));
  }
}

function ungreyLinks() {
  for (const link of document.querySelectorAll<HTMLElement>(
    "[data-needs-connection]",
  )) {
    delete link.dataset.needsConnection;
  }
}

/** The saved puzzle files, and Home's copy when it is stored. */
async function readSaved() {
  const { saved } = await readDevice();
  return (await caches.match(HOME_COPY)) ? [...saved, HOME_COPY] : saved;
}

export async function guardLinks() {
  // Read ahead: a click has to be decided on the spot
  const saved = await readSaved();
  const root = document.documentElement.dataset;
  // Home's copy is offline whatever the browser says, until it is left
  const isCopy = root.copy !== undefined;
  // Back meanwhile, or another call got here first
  if ((navigator.onLine && !isCopy) || root.offline !== undefined) return;

  const listeners = new AbortController();
  const { open, close } = makeDialog(listeners.signal);
  // Links marked `data-offline-ok` are played in place
  const isShut = (link: HTMLAnchorElement) =>
    !link.closest("[data-offline-ok]") &&
    needsConnection(link.href, location.href, saved);
  // Islands add links later
  const observer = new MutationObserver(() => greyLinks(isShut));
  const stop = () => {
    observer.disconnect();
    listeners.abort();
    close();
    ungreyLinks();
    delete root.offline;
  };

  document.addEventListener(
    "click",
    (event) => {
      if (!isShutClick(event, isShut)) return;
      event.preventDefault();
      open();
    },
    listeners,
  );
  document.addEventListener(
    "submit",
    (event) => {
      if (!isShutSubmit(event)) return;
      event.preventDefault();
      open();
    },
    listeners,
  );
  if (!isCopy) {
    addEventListener("online", stop, listeners);
    // A page brought back from history may have missed `online`
    addEventListener("pageshow", () => navigator.onLine && stop(), listeners);
  }

  greyLinks(isShut);
  observer.observe(document.body, { childList: true, subtree: true });
  // Puts "Offline" in the header and greys what needs a connection
  root.offline = "";
}
