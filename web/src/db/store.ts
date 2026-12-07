// Objects are reached through `exports` (decision 52), never a named binding.
import { exports } from "cloudflare:workers";

/** The name of each one-per-app object: `idFromName(singletonName)`. */
export const singletonName = "main";

/** Placement is fixed at the first `get()`: the store lives in western Europe. */
const hint = { locationHint: "weur" } as const;

function singleton<T extends Rpc.DurableObjectBranded>(
  ns: DurableObjectNamespace<T>,
) {
  return ns.get(ns.idFromName(singletonName), hint);
}

export function puzzle(slug: string) {
  const ns = exports.PuzzleDO;
  return ns.get(ns.idFromName(slug), hint);
}

/**
 * An imported PlayerDO must always be reached by `idFromName`: inside the
 * object `ctx.id.name` is undefined when the caller used `idFromString`, which
 * would register a second, non-legacy row.
 *
 * `newUniqueId()` ids are 64 hex chars; an imported Deno id is a 36-char UUID, reached by name. */
export function player(playerId: string) {
  const players = exports.PlayerDO;
  const isUniqueId = /^[0-9a-f]{64}$/.test(playerId);
  return players.get(
    isUniqueId ? players.idFromString(playerId) : players.idFromName(playerId),
  );
}

export function highscore() {
  return singleton(exports.HighscoreDO);
}

export function registry() {
  return singleton(exports.RegistryDO);
}

export function feedback() {
  return singleton(exports.FeedbackDO);
}

export function auth() {
  return singleton(exports.AuthDO);
}

/** A fresh player id; it reaches no object, so a GET mints nothing. */
export function newPlayerId(): string {
  return exports.PlayerDO.newUniqueId().toString();
}
