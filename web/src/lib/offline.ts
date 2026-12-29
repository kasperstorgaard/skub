// What the service worker and the offline puzzle page agree on.
import type { DeviceList } from "@/game/recommendation.ts";
import type { Puzzle } from "@/game/types.ts";
import { getReturnTo } from "@/lib/return-to.ts";

/** The document that answers any puzzle URL offline. */
export const OFFLINE_PUZZLE = "/puzzles/offline";

/** The page that stands in for any other that can't be reached. */
export const OFFLINE_PAGE = "/offline";

/** The address Home's copy is stored under: the page then knows it is one. */
export const HOME_COPY = "/?offline";

/** The player's list of puzzles to keep; the worker stores the answer. */
export const DEVICE_LIST = "/api/puzzles";

/** The cache of puzzle files, kept by every build. Holds the player's list too. Bump with either's shape, or when a shipped puzzle's file changes: the worker drops the old name. */
export const PUZZLE_CACHE = "skub-puzzles-2";

/** A puzzle as the device keeps it: the same for every player and build. */
export type PuzzleFile = Pick<
  Puzzle,
  | "name"
  | "number"
  | "onboardingLevel"
  | "board"
  | "minMoves"
  | "flashStart"
  | "mediumStart"
  | "easyStart"
> & {
  /** The puzzle's day in the archive; null when it has none. Made server-side: browsers may lack Temporal. */
  archiveHref: string | null;
};

export function getPuzzleFileHref(slug: string) {
  return `/api/puzzles/${slug}`;
}

/** The slug a puzzle page's path names; undefined for any other path. */
export function getPuzzleSlug(pathname: string): string | undefined {
  return /^\/puzzles\/([^/]+)$/.exec(pathname)?.[1];
}

/** Whether a page may load before its link is followed: some only look like pages, and log out or reset. */
export function canLoadAhead(pathname: string) {
  return /^\/(highscore|profile|puzzles(\/[^/]+(\/solutions)?)?)?$/.test(
    pathname,
  );
}

/** Marks a page loaded ahead, which may never be seen. */
export const AHEAD_HEADER = "x-ahead";

/** Whether a page opens without a connection: Home with its copy stored, or a puzzle whose file is saved. */
export function canOpenOffline(pathname: string, saved: readonly string[]) {
  if (pathname === "/") return saved.includes(HOME_COPY);
  const slug = getPuzzleSlug(pathname);
  return slug !== undefined && saved.includes(getPuzzleFileHref(slug));
}

/** Whether following a link from `from` loads a page of this site that the device can't open. */
export function needsConnection(
  href: string,
  from: string,
  saved: readonly string[],
) {
  const to = new URL(href);
  const here = new URL(from);
  // Moves within the page
  const isAnchor =
    to.hash && to.pathname === here.pathname && to.search === here.search;
  // No stored page has these dialogs
  const dialog = to.searchParams.get("dialog");
  const isServerDialog = dialog === "feedback" || dialog === "level";
  return (
    to.origin === here.origin &&
    !isAnchor &&
    (isServerDialog || !canOpenOffline(to.pathname, saved))
  );
}

/** Whether submitting a form from `from` sends a write to this site. */
export function needsConnectionToSend(
  { method, action }: { method: string | null; action: string | null },
  from: string,
) {
  const to = new URL(action ?? "", from);
  return method?.toLowerCase() === "post" && to.origin === new URL(from).origin;
}

/**
 * Where the player was going when the offline page came up at `href`: its
 * `return`, else the address itself; Home when that is nowhere to go.
 */
export function getOfflineTarget(href: string): string {
  const url = new URL(href);
  const back = url.searchParams.get("return");
  const target = getReturnTo(back ?? href, url.origin);
  const { pathname } = new URL(target, url.origin);
  return pathname === OFFLINE_PAGE ? "/" : target;
}

/** A write waiting to be sent, by the address it posts to. */
type Waiting = { action: string };

/** The puzzles with a solve waiting, one per solve; hints wait too, but nobody is told. */
export function listSolvedSlugs(entries: Waiting[]): string[] {
  return entries.flatMap(
    ({ action }) => getPuzzleSlug(action.split("?")[0]) ?? [],
  );
}

/** Whether a hint used on the puzzle is waiting, at any level. */
export function isHintWaiting(entries: Waiting[], slug: string) {
  return entries.some(
    ({ action }) => action.split("?")[0] === `/puzzles/${slug}/hint`,
  );
}

/** What the device holds: the player's list, the saved files' paths, and the puzzles with a solve waiting to be sent. */
export type Device = {
  list: DeviceList;
  saved: readonly string[];
  waiting: readonly string[];
};

/** The released puzzles whose files are saved; onboarding ones aren't in the rotation. */
function listSaved({ list, saved }: Device) {
  return [...list.unsolved, ...Object.keys(list.solved)].filter((slug) =>
    saved.includes(getPuzzleFileHref(slug)),
  );
}

/**
 * The puzzle to play next without a connection: an unsolved onboarding one,
 * else a random unsolved one, else a random solved one. Undefined with none saved.
 */
export function pickNextSlug(
  device: Device,
  // Returns [0, 1), like Math.random
  { excluded, random = Math.random }: PickOptions,
): string | undefined {
  const { list, saved, waiting } = device;
  // A waiting solve of another puzzle puts the player past onboarding too
  const isPast = waiting.some((slug) => list.unsolved.includes(slug));
  const onboarding = list.onboarding.find(
    (slug) =>
      !isPast &&
      saved.includes(getPuzzleFileHref(slug)) &&
      !waiting.includes(slug) &&
      !excluded.includes(slug),
  );
  if (onboarding) return onboarding;

  const open = listSaved(device).filter((slug) => !excluded.includes(slug));
  const unsolved = open.filter(
    (slug) => !(slug in list.solved) && !waiting.includes(slug),
  );
  const pool = unsolved.length ? unsolved : open;
  return pool[Math.floor(random() * pool.length)];
}

type PickOptions = { excluded: readonly string[]; random?: () => number };

/** How many released puzzles are on the device, and how many of them are solved. */
export function getDeviceText(device: Device): string {
  const slugs = listSaved(device);
  const solved = slugs.filter(
    (slug) => slug in device.list.solved || device.waiting.includes(slug),
  );
  const puzzles = slugs.length === 1 ? "1 puzzle" : `${slugs.length} puzzles`;
  return `${puzzles} on this device, ${solved.length} solved.`;
}
