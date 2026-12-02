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

async function resetPlayer(
  objects: typeof store,
  playerId: string,
): Promise<void> {
  const stub = objects.player(playerId);
  const [subs, sessions] = await Promise.all([
    stub.listSubs(),
    stub.listSessions(),
  ]);
  // Auth objects first: once the player is gone nothing points to them.
  await Promise.all([
    ...subs.map((sub) => objects.sub(sub).reset()),
    ...sessions
      .filter((session) => session.legacy)
      .map((session) => objects.legacySession(session.id).reset()),
  ]);
  await stub.reset();
}

/** Test-only: empties every object. Players listed first, then puzzles, players with their auth objects, singletons, the registry last. */
export async function resetStore(
  objects: typeof store,
  slugs: Iterable<string>,
): Promise<{ players: number; puzzles: number }> {
  const playerIds = await listPlayerIds(objects);

  // Puzzles before players: a pending solve can't reach an already-reset player.
  const puzzleSlugs = [...slugs];
  await Promise.all(puzzleSlugs.map((slug) => objects.puzzle(slug).reset()));

  await Promise.all(playerIds.map((id) => resetPlayer(objects, id)));

  await Promise.all([objects.highscore().reset(), objects.feedback().reset()]);
  await objects.registry().reset();
  return { players: playerIds.length, puzzles: puzzleSlugs.length };
}
