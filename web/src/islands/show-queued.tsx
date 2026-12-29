import type { OfflineSolveDialog } from "@/components/offline-solve-dialog.tsx";
import { getSavedHref } from "@/game/actions/solve.ts";

/**
 * A queued solve stays in place: its address is marked saved, so a reload online
 * doesn't offer to save it again, and its dialog is loaded only now. Once the
 * server has taken it, the page its answer names shows the marks; a refused one stays.
 */
export async function showQueued(
  solve: Parameters<typeof getSavedHref>[0] &
    Pick<Parameters<typeof OfflineSolveDialog>[0], "puzzle">,
  answered: Promise<string | false>,
) {
  // Not for a hint: Firefox asks the player
  navigator.storage.persist?.();
  history.replaceState(history.state, "", getSavedHref(solve));
  // `leave` changes the address before the page goes
  const { href } = location;
  const [{ OfflineSolveDialog }, { findNextPuzzle }, { watchLeave }] =
    await Promise.all([
      import("@/components/offline-solve-dialog.tsx"),
      import("@/lib/next-puzzle.ts"),
      import("@/lib/leave.ts"),
    ]);
  const showStars = watchLeave();
  answered.then((landed) => landed && showStars(landed));
  const nextSlug = await findNextPuzzle(solve.slug);

  return <OfflineSolveDialog {...{ href, ...solve, nextSlug }} />;
}
