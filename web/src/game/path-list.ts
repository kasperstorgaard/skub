import type { Region } from "@/game/region.ts";
import type { Score } from "@/game/score.ts";

/** Paths the list shows, and the players named under a path's claimer. */
export const LISTED_PATHS = 6;
export const LISTED_PLAYERS = 5;

/** One player's solve on a path, as the list names it. */
export type PathSolution = {
  id: string;
  playerId: string;
  name: string;
  score: Score;
  /** Where the solve was made from; unset when unknown. */
  region?: Region;
};

/** A path, how many players found it, and the first of them, earliest first. */
export type PathSummary<T> = {
  canonicalKey: string;
  moves: number;
  count: number;
  solutions: T[];
};

/** A path as the page lists it: who claimed it, and who found it after. */
export type ListedPath<T> = {
  canonicalKey: string;
  moves: number;
  claimer: T;
  others: T[];
  /** Players on the path past the ones named */
  more: number;
  /** The viewer found it but isn't named: "you" stands in with this solve's marks, out of `more`. */
  you: FoundPath | null;
};

/** A path a player found, the stars it earned them, and where from. */
export type FoundPath = { canonicalKey: string; score: Score; region?: Region };

export type PathViewer<T> = {
  id: string;
  /** Every path the viewer found */
  found: FoundPath[];
  /** The viewer's latest path, wherever it ranks */
  latest: PathSummary<T> | null;
};

/**
 * The list's paths: the first `LISTED_PATHS` of the ranked groups, and the
 * viewer's latest path as an extra when it isn't one of them.
 */
export function selectPaths<T extends { playerId: string }>(
  groups: PathSummary<T>[],
  viewer: PathViewer<T>,
): { paths: ListedPath<T>[]; extra: ListedPath<T> | null } {
  const paths = groups
    .slice(0, LISTED_PATHS)
    .map((group) => listPath(group, viewer));
  const { latest } = viewer;
  const isShown = paths.some(
    (path) => path.canonicalKey === latest?.canonicalKey,
  );
  return { paths, extra: latest && !isShown ? listPath(latest, viewer) : null };
}

function listPath<T extends { playerId: string }>(
  group: PathSummary<T>,
  viewer: PathViewer<T>,
): ListedPath<T> {
  const [claimer, ...rest] = group.solutions;
  const others = rest.slice(0, LISTED_PLAYERS);
  const isNamed = [claimer, ...others].some(
    (solution) => solution.playerId === viewer.id,
  );
  const mine = viewer.found.find(
    (path) => path.canonicalKey === group.canonicalKey,
  );
  const you = mine && !isNamed ? mine : null;
  return {
    canonicalKey: group.canonicalKey,
    moves: group.moves,
    claimer,
    others,
    more: Math.max(group.count - 1 - others.length - (you ? 1 : 0), 0),
    you,
  };
}
