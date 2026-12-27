// The offline page: the dialog, and on to where the player was heading once a request gets through.
import { watchLeave } from "@/lib/leave.ts";
import { readDevice } from "@/lib/next-puzzle.ts";
import { getOfflineTarget } from "@/lib/offline.ts";
import { showOfflineDialog } from "@/lib/show-offline-dialog.ts";
import { watchConnection } from "@/lib/watch-connection.ts";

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
  const connection = watchConnection(() => goOn(target));

  const { dismiss } = showOfflineDialog(await readDevice());
  if (!canClose) dismiss.textContent = "Try again";
  dismiss.addEventListener("click", () => {
    if (!canClose) return location.reload();
    connection.stop();
    // History, not an address: only that can bring a page back without a connection
    history.back();
  });
}
