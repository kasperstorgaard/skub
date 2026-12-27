// Home's stored copy: Home in the offline state, until the real one can be loaded.
import { guardLinks } from "@/islands/guard-links.ts";
import { watchLeave } from "@/lib/leave.ts";
import { sendOutbox } from "@/lib/outbox.ts";
import { watchConnection } from "@/lib/watch-connection.ts";

/** Sends what waits, then loads Home; not under an open dialog. */
function watch() {
  const goOn = watchLeave();
  return watchConnection(async () => {
    await sendOutbox(AbortSignal.timeout(5000));
    // The next check after it closes
    if (document.querySelector("dialog[open]")) return false;
    goOn("/");
  });
}

export async function showHomeCopy() {
  // First, so that a tap it answers is seen as answered
  if (navigator.serviceWorker?.controller) await guardLinks();
  let connection = watch();
  // Brought back from history, after a tap that led away
  window.addEventListener("pageshow", ({ persisted }) => {
    if (!persisted) return;
    // Left open by "Play a puzzle", it would hold the reload back
    document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
    connection.stop();
    connection = watch();
  });
}
