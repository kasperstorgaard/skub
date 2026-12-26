// Without a connection, a link to a page that can't open opens a dialog over this one.
import { readDevice } from "@/lib/next-puzzle.ts";
import { needsConnection } from "@/lib/offline.ts";
import { showOfflineDialog } from "@/lib/show-offline-dialog.ts";

export async function guardLinks() {
  // Read ahead: a click has to be decided on the spot
  const { saved } = await readDevice();
  // Back meanwhile
  if (navigator.onLine) return;

  const listeners = new AbortController();
  let shown: HTMLDialogElement | undefined;

  const close = () => {
    // Closed first, so focus returns to the link
    shown?.close();
    shown?.remove();
  };
  const open = async () => {
    // Read again: a solve may have been made since
    const device = await readDevice();
    if (listeners.signal.aborted) return;
    close();
    const { dialog, dismiss } = showOfflineDialog(device);
    dismiss.addEventListener("click", close);
    shown = dialog;
  };

  const onClick = (event: MouseEvent) => {
    const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
    const isModified = metaKey || ctrlKey || shiftKey || altKey;
    // Prevented: the page has its own answer to this link
    if (event.defaultPrevented || button !== 0 || isModified) return;
    const target = event.target as Element;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link || !needsConnection(link.href, location.href, saved)) return;
    event.preventDefault();
    open();
  };
  const stop = () => {
    listeners.abort();
    close();
    delete document.documentElement.dataset.offline;
  };
  document.addEventListener("click", onClick, listeners);
  addEventListener("online", stop, listeners);
  // Says the links are guarded
  document.documentElement.dataset.offline = "";
}
