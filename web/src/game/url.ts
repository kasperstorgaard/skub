import type { Level } from "@/game/levels.ts";
import {
  decodeMove,
  decodeMoves,
  decodePosition,
  encodeMove,
  encodeMoves,
  encodePosition,
} from "@/game/strings.ts";
import type { Move, Position, Puzzle } from "@/game/types.ts";

/**
 * All state needed to represent the current game
 */
export type GameState = {
  // What moves have been made
  moves: Move[];
  // What position is currently active/selected, if any
  active?: Position;
  // Current position in the move list (for undo/redo)
  // note: this allows for perfect undo/redo, as no state is lost.
  cursor?: number;
  // The hinted move to show on the board, and the moves left from it
  hint?: { move: Move; left: number };
};

/** A decoded state always has its cursor. */
export type DecodedState = GameState & { cursor: number };

/** The level a URL asks for (`?level=`), or null when absent or unknown. */
export function getLevelParam(params: URLSearchParams): Level | null {
  const level = params.get("level");
  return level === "easy" || level === "medium" || level === "hard"
    ? level
    : null;
}

/** The query string that keeps a level, or empty. */
export function levelQuery(level?: Level | null): string {
  return level ? `?level=${level}` : "";
}

/** A high score board's link: its period, and its level when one is asked. */
export function getHighscoreHref(
  period: "week" | "all",
  level: Level | null,
): string {
  const params = new URLSearchParams();
  if (period === "all") params.set("period", period);
  if (level) params.set("level", level);
  return params.size ? `/highscore?${params}` : "/highscore";
}

/** Rebuilds the state params of `url`, keeping its level. */
function setState(url: URL, state: GameState) {
  const level = getLevelParam(url.searchParams);
  const params = new URLSearchParams(encodeState(state));
  if (level) params.set("level", level);
  url.search = params.toString();
}

/**
 * Encodes all the game state into URL parameters
 * @param state
 * @returns search params string
 */
export function encodeState({ moves, active, cursor, hint }: GameState) {
  const params = new URLSearchParams();

  if (moves.length) {
    params.set("moves", encodeMoves(moves));
  }

  if (active != null) {
    params.set("active", encodePosition(active));
  }

  if (moves.length && cursor != null) {
    params.set("cursor", cursor.toString());
  }

  if (hint != null) {
    params.set("hint_move", encodeMove(hint.move));
    params.set("hint_left", hint.left.toString());
  }

  return params.toString();
}

/** How many of the URL's moves are played: all of them unless `cursor` says. */
export function decodeCursor(params: URLSearchParams, moveCount: number) {
  const cursor = parseInt(params.get("cursor") ?? "", 10);
  return cursor >= 0 ? cursor : moveCount;
}

/**
 * Decodes the game state from URL parameters
 * @param urlOrHref
 * @returns Game state
 */
export function decodeState(urlOrHref: URL | string): DecodedState {
  // Handle both full URLs and query strings
  const url = new URL(urlOrHref);
  const params = url.searchParams;

  const moveParam = params.get("moves");
  const moves = moveParam ? decodeMoves(moveParam) : [];

  const activeParam = params.get("active");
  const active = activeParam ? decodePosition(activeParam) : undefined;

  const hintMove = params.get("hint_move");
  const hintLeft = parseInt(params.get("hint_left") ?? "", 10);
  const hint =
    hintMove && hintLeft > 0
      ? { move: decodeMove(hintMove), left: hintLeft }
      : undefined;

  return {
    active,
    cursor: decodeCursor(params, moves.length),
    moves,
    hint,
  };
}

/** `decodeState` for a URL that may be garbage: no state, not a throw. */
export function decodeStateOrEmpty(urlOrHref: URL | string): DecodedState {
  try {
    return decodeState(urlOrHref);
  } catch {
    return { moves: [], cursor: 0 };
  }
}

type GetMoveOptions = DecodedState & {
  href: string;
};

/**
 * Builds an href reflecting new moves applied at the current cursor position,
 * discarding any moves after the cursor (redo history).
 * Clears the hint.
 */
export function getMovesHref(
  newMoves: Move[],
  { href, moves, cursor }: GetMoveOptions,
) {
  const updatedMoves = [...moves.slice(0, cursor), ...newMoves];
  const url = new URL(href);

  setState(url, {
    moves: updatedMoves,
    cursor: updatedMoves.length,
    active: newMoves[newMoves.length - 1][1],
  });

  return url.href;
}

type GetActiveHrefOptions = GameState & { href: string };

/**
 * Builds an href with the given position set as the active (selected) piece.
 * Preserves all other state including any active hint.
 */
export function getActiveHref(
  active: Position,
  { href, ...state }: GetActiveHrefOptions,
) {
  const url = new URL(href);

  setState(url, {
    ...state,
    active,
  });

  return url.href;
}

/** The same URL with the cursor moved and the hint, which is of one position, cleared. */
function setCursor(href: string, cursor: number) {
  const url = new URL(href);
  url.searchParams.set("cursor", cursor.toString());
  for (const key of ["hint", "hint_move", "hint_left", "hint_none"]) {
    url.searchParams.delete(key);
  }
  return url.href;
}

// Builds an href with the cursor moved back one step; nothing else changes. Clears the hint.
export function getUndoHref(href: string, state: DecodedState) {
  return setCursor(href, Math.max(state.cursor - 1, 0));
}

// Builds an href with the cursor moved forward one step; nothing else changes. Clears the hint.
export function getRedoHref(href: string, state: DecodedState) {
  return setCursor(href, Math.min(state.cursor + 1, state.moves.length));
}

// Strips all game-state params (moves, active, cursor, hint) from the URL.
export function getResetHref(href: string) {
  const url = new URL(href);

  url.searchParams.delete("active");
  url.searchParams.delete("cursor");
  url.searchParams.delete("moves");
  url.searchParams.delete("hint");
  url.searchParams.delete("hint_move");
  url.searchParams.delete("hint_left");
  url.searchParams.delete("hint_none");
  url.searchParams.delete("dialog");
  url.searchParams.delete("saved");

  return url.href;
}

/** The same board with the hinted move and the moves left in the URL. */
export function getHintResultHref(
  href: string,
  hint: { move: Move; left: number },
) {
  const url = new URL(href);
  url.searchParams.set("hint_move", encodeMove(hint.move));
  url.searchParams.set("hint_left", hint.left.toString());
  return url.href;
}

/** The same board with the hint dialog open. */
export function getHintOpenHref(href: string) {
  const url = new URL(href);
  // A picker closed in place (offline) leaves its param in the href
  url.searchParams.delete("dialog");
  url.searchParams.set("hint", "1");
  return url.href;
}

/** The same board marked as searched with no hint found. */
export function getHintNoneHref(href: string) {
  const url = new URL(href);
  url.searchParams.set("hint_none", "1");
  return url.href;
}

/** Whether the URL says a search found no hint. */
export function isHintNone(href: string) {
  return new URL(href).searchParams.get("hint_none") === "1";
}

/** Whether two URLs describe the same board: same moves, cursor, variant and level. */
export function isSameBoard(a: string, b: string) {
  const [first, second] = [new URL(a).searchParams, new URL(b).searchParams];
  return ["moves", "cursor", "variant", "level"].every(
    (key) => first.get(key) === second.get(key),
  );
}

/** The same board with the hint dialog closed; a hinted move stays. */
export function getHintCloseHref(href: string) {
  const url = new URL(href);
  url.searchParams.delete("hint");
  url.searchParams.delete("hint_none");
  return url.href;
}

/** The same solved board with the celebration closed (`?closed=1`). */
export function getCelebrationCloseHref(href: string) {
  const url = new URL(href);
  url.searchParams.set("closed", "1");
  return url.href;
}

/** The same board with the level picker open (`?dialog=level`). */
export function getLevelOpenHref(href: string) {
  const url = new URL(href);
  // A hint or a reported error would take the picker's place
  for (const key of ["hint", "hint_none", "from", "error"]) {
    url.searchParams.delete(key);
  }
  url.searchParams.set("dialog", "level");
  return url.href;
}

/** The same board with the level picker closed. */
export function getLevelCloseHref(href: string) {
  const url = new URL(href);
  url.searchParams.delete("dialog");
  // Else the hint would open unasked
  url.searchParams.delete("hint");
  return url.href;
}

/** Whether the URL asks for the level picker. */
export function isLevelPickerAsked(url: URL): boolean {
  return url.searchParams.get("dialog") === "level";
}

/** Whether the URL asks for the Flash variant (`?variant=flash`). */
export function isFlashVariant(params: URLSearchParams): boolean {
  return params.get("variant") === "flash";
}

/** The query string for a board: Flash's variant, else the level, or empty. */
export function variantQuery(board: {
  flash?: boolean;
  level?: Level | null;
}): string {
  return board.flash ? flashQuery(true) : levelQuery(board.level);
}

/** Marks the params with a board's Flash variant, or else its level. */
export function setVariant(
  params: URLSearchParams,
  board: { flash?: boolean; level?: Level | null },
): void {
  if (board.flash) setFlashVariant(params);
  else if (board.level) params.set("level", board.level);
}

/** Marks the params as the Flash variant. */
export function setFlashVariant(params: URLSearchParams): void {
  params.set("variant", "flash");
}

/** The query string that keeps the Flash variant, or empty. */
export function flashQuery(flash?: boolean): string {
  return flash ? "?variant=flash" : "";
}

// Reads the `replay_speed` search param from a URL
export function getReplaySpeed(urlOrHref: URL | string): number | null {
  const url = typeof urlOrHref === "string" ? new URL(urlOrHref) : urlOrHref;

  const rawValue = url.searchParams.get("replay_speed");
  const value = parseFloat(rawValue ?? "");
  return isNaN(value) ? null : value;
}

// Reads the `page` search param from a URL
export function getPage(urlOrHref: URL | string) {
  const url = typeof urlOrHref === "string" ? new URL(urlOrHref) : urlOrHref;
  const pageParam = url.searchParams.get("page");

  if (!pageParam) return null;

  const parsed = parseInt(pageParam, 10);
  return Number.isNaN(parsed) ? 1 : parsed;
}

// Reads the ?date=YYYY-MM-DD param. Returns null if absent or invalid.
export function getArchiveDate(urlOrHref: URL | string) {
  const url = typeof urlOrHref === "string" ? new URL(urlOrHref) : urlOrHref;
  const date = url.searchParams.get("date");

  if (!date) return null;

  try {
    return Temporal.PlainDate.from(date);
  } catch {
    throw new Error("Unable to parse archive date");
  }
}

/**
 * Returns the archive URL that lands on this puzzle's release date,
 * or null for entries without a `number` (tutorial / onboarding).
 * Release date = day-of-year (`number`) within the year of `createdAt`.
 */
export function getPuzzleArchiveHref(puzzle: Puzzle): string | null {
  if (puzzle.number === undefined) return null;
  const releaseDate = new Temporal.PlainDate(
    puzzle.createdAt.getFullYear(),
    1,
    1,
  ).add({ days: puzzle.number - 1 });
  return `/puzzles?date=${releaseDate.toString()}`;
}

/** A puzzle page's way back: to its day in the archive, else home. */
export function getBackLink(archiveHref: string | null) {
  return archiveHref
    ? { href: archiveHref, label: "Go to puzzles" }
    : { href: "/", label: "Go to home" };
}

/** Where a moves error's "Start over" goes: the board without moves or `?error=`. */
export function getStartOverHref(href: string) {
  const url = new URL(getResetHref(href));
  url.searchParams.delete("error");
  return url.href;
}
