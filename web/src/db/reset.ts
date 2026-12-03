import type * as store from "#/db/store.ts";

const pageSize = 100;

/** Every registered player id, read in pages. */
async function listPlayerIds(
  objects: typeof store,
  after = 0,
): Promise<string[]> {
  const page = await objects.registry().listPlayers({ after, limit: pageSize });
  const ids = page.map((row) => row.playerId);
  if (page.length < pageSize) return ids;
  const rest = await listPlayerIds(objects, page[page.length - 1].cursor);
  return [...ids, ...rest];
}

/** Test-only: empties every object. Players listed first, then puzzles, players, singletons, the registry last. */
export async function resetStore(
  objects: typeof store,
  slugs: Iterable<string>,
): Promise<{ players: number; puzzles: number }> {
  const playerIds = await listPlayerIds(objects);

  // Puzzles before players: a pending solve can't reach an already-reset player.
  const puzzleSlugs = [...slugs];
  await Promise.all(puzzleSlugs.map((slug) => objects.puzzle(slug).reset()));

  await Promise.all(playerIds.map((id) => objects.player(id).reset()));

  await Promise.all([
    objects.highscore().reset(),
    objects.feedback().reset(),
    objects.auth().reset(),
  ]);
  await objects.registry().reset();
  return { players: playerIds.length, puzzles: puzzleSlugs.length };
}
