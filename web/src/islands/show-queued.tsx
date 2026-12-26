import { getSavedHref } from "@/game/actions/solve.ts";

/**
 * A queued solve stays in place: its address is marked saved, so a reload online
 * doesn't offer to save it again, and its dialog is loaded only now.
 */
export async function showQueued(
  solve: Parameters<typeof getSavedHref>[0],
  answered: Promise<boolean>,
) {
  // Not for a hint: Firefox asks the player
  navigator.storage.persist?.();
  history.replaceState(history.state, "", getSavedHref(solve));
  const [{ OfflineSolveDialog }, { findNextPuzzle }] = await Promise.all([
    import("@/components/offline-solve-dialog.tsx"),
    import("@/lib/next-puzzle.ts"),
  ]);
  const nextSlug = await findNextPuzzle(solve.slug);

  return (
    <OfflineSolveDialog
      href={location.href}
      nextSlug={nextSlug}
      answered={answered}
    />
  );
}
