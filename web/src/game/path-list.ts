import type { ScoreKind } from "@/game/score.ts";

/** Paths the list shows, and the players named under a path's claimer. */
export const LISTED_PATHS = 6;
export const LISTED_PLAYERS = 5;

/** One player's solve on a path, as the list names it. */
export type PathSolution = {
  id: string;
  playerId: string;
  name: string;
  stars: ScoreKind[];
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
  /** The viewer found it but isn't named: "you" stands in with these stars, out of `more`. */
  you: ScoreKind[] | null;
};

/** A path a player found, and the stars it earned them. */
export type FoundPath = { canonicalKey: string; stars: ScoreKind[] };

export type PathViewer<T> = {
  id: string;
  /** Every path the viewer found */
  found: FoundPath[];
  /** The viewer's latest path, wherever it ranks */
  latest: PathSummary<T> | null;
};

/** A player's own solves as paths of one, every one listed. */
export function listOwnPaths<T>(groups: PathSummary<T>[]): ListedPath<T>[] {
  return groups.map(({ canonicalKey, moves, solutions: [claimer] }) => ({
    canonicalKey,
    moves,
    claimer,
    others: [],
    more: 0,
    you: null,
  }));
}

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
  const you = mine && !isNamed ? mine.stars : null;
  return {
    canonicalKey: group.canonicalKey,
    moves: group.moves,
    claimer,
    others,
    more: Math.max(group.count - 1 - others.length - (you ? 1 : 0), 0),
    you,
  };
}
