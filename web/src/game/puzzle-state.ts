import { getFeedbackStep, type FeedbackStep } from "@/game/actions/feedback.ts";
import { isLooped, isValidSolution, resolveMoves } from "@/game/board.ts";
import { getLevelStart } from "@/game/level-start.ts";
import type { Level } from "@/game/levels.ts";
import type { LevelVsTop } from "@/game/progress.ts";
import type { ScoreKind } from "@/game/score.ts";
import { decodeMoves } from "@/game/strings.ts";
import type { Board, Move, Puzzle } from "@/game/types.ts";
import { getLevelParam, isFlashVariant } from "@/game/url.ts";

/** The board a URL describes, derived from the moves in it. */
export type PlayState = {
  /** The moves played: those up to the cursor. */
  moves: Move[];
  /** The board after them, and the start board when the moves are invalid. */
  board: Board;
  solved: boolean;
  /** Flash is on: the board starts after the puzzle's Flash start. */
  flash: boolean;
  /** A lower level is on: the board starts after that level's start. */
  level: Level | null;
  /** The moves in the URL don't play, or a write reported `?error=`. */
  error: string | null;
};

type PlayPuzzle = Pick<
  Puzzle,
  "board" | "flashStart" | "mediumStart" | "easyStart"
>;

/**
 * What the URL's moves, cursor, `?variant=flash` and `?level=` come to on the
 * puzzle. Moves that don't decode or play give the start board and an error.
 * Flash only applies to a puzzle that has a Flash start, and a level to one
 * that has its start; Flash wins over a level.
 */
export function derivePlayState(url: URL, puzzle: PlayPuzzle): PlayState {
  const { searchParams } = url;
  const flashStart = isFlashVariant(searchParams) && puzzle.flashStart;
  const flash = !!flashStart;
  const asked = flash ? null : getLevelParam(searchParams);
  const levelStart = getLevelStart(puzzle, asked);
  const level = levelStart.length ? asked : null;
  const opening = flashStart || levelStart;
  const start = opening.length
    ? resolveMoves(puzzle.board, opening)
    : puzzle.board;
  const reported = searchParams.get("error") || null;

  try {
    const encoded = searchParams.get("moves");
    const all = encoded ? decodeMoves(encoded) : [];
    const cursor = parseInt(searchParams.get("cursor") ?? "", 10);
    const moves = all.slice(0, cursor >= 0 ? cursor : all.length);
    const board = resolveMoves(start, moves);

    return {
      moves,
      board,
      solved: isValidSolution(board),
      flash,
      level,
      error: reported,
    };
  } catch {
    // Derived invalid moves replace a reported ?error=.
    return {
      moves: [],
      board: start,
      solved: false,
      flash,
      level,
      error: "invalid move",
    };
  }
}

/**
 * What play is measured against: the board it starts from, whether a piece
 * circles between portals (no moves until it is undone), and the shortest path
 * from that start.
 */
export function derivePlayRules(
  puzzle: Pick<
    Puzzle,
    "board" | "flashStart" | "mediumStart" | "easyStart" | "minMoves"
  >,
  play: Pick<PlayState, "moves" | "flash" | "level">,
) {
  const opening = play.flash
    ? (puzzle.flashStart ?? [])
    : getLevelStart(puzzle, play.level);
  const start = opening.length
    ? resolveMoves(puzzle.board, opening)
    : puzzle.board;

  return {
    start,
    locked: isLooped(start, play.moves),
    // A start plays a shorter puzzle: its shortest is the rest after it.
    minMoves: puzzle.minMoves - opening.length,
  };
}

/**
 * Whether the board played is Flash's: the Flash variant, or the level Flash
 * maps to.
 */
export function isOnFlashBoard(
  play: Pick<PlayState, "flash" | "level">,
  flashLevel?: Level,
): boolean {
  return play.flash || (!!flashLevel && play.level === flashLevel);
}

/** The one thing a puzzle page shows beside the board. */
export type PuzzleState =
  | { kind: "play" }
  | { kind: "error"; message: string }
  | { kind: "hint" }
  /** The rating dialog, asking or answering. */
  | { kind: "feedback"; step: FeedbackStep }
  /** `on`: Flash is already on, so the dialog only explains it. */
  | { kind: "flash"; on: boolean }
  | { kind: "name" }
  /** The level picker, on a bare URL with no lock. */
  | { kind: "pick"; levels: Level[] }
  /** `save`: a named player whose solve of the viewed variant isn't recorded. */
  | { kind: "celebrate"; stars: ScoreKind[]; save: boolean };

type StatePlayer = {
  /** The board's level against the player's top level. */
  levelVsTop?: LevelVsTop;
  name: string | null;
  /** The stars earned on this puzzle: a variant's star is there once its solve is recorded. */
  stars: ScoreKind[];
};

/**
 * The page's sub-state, one at a time, first match wins: an error; the rating
 * dialog asked for by `?dialog=feedback` (or its answer), over a solved board
 * too; a solved board, as the name form for a player without a name, and the
 * celebration for one with, which offers to save while the solve isn't
 * recorded yet (no star for the variant viewed) and `?saved=1` isn't set, or play when `?closed=1` closed it; the hint asked for by
 * `?hint=1`; the Flash dialog asked for by `?flash=1`; the level picker on a bare URL; otherwise play. Solved is derived from the board, never from a param, so a reload
 * lands on the same state.
 */
export function getPuzzleState(
  url: URL,
  player: StatePlayer,
  play: Pick<PlayState, "solved" | "flash" | "error"> & {
    /** The board is Flash's, by variant or by its level. */
    onFlashBoard?: boolean;
    /** The levels on offer; with two or more, a bare URL asks which to play. */
    levels?: Level[];
  },
): PuzzleState {
  if (play.error) return { kind: "error", message: play.error };
  const feedback = getFeedbackStep(url);
  if (feedback) return { kind: "feedback", step: feedback };
  if (play.solved) {
    if (!player.name) return { kind: "name" };
    if (url.searchParams.get("closed") === "1") return { kind: "play" };
    // Another level's solve is always offered; the same level's only while the result lacks the star.
    const lacks = !player.stars.includes(play.flash ? "flash" : "solve");
    const other =
      player.levelVsTop === "above" || player.levelVsTop === "below";
    const save = url.searchParams.get("saved") !== "1" && (other || lacks);
    return { kind: "celebrate", stars: player.stars, save };
  }
  if (url.searchParams.get("hint") === "1") return { kind: "hint" };
  if (url.searchParams.get("flash") === "1")
    return { kind: "flash", on: play.flash || !!play.onFlashBoard };
  // A bare URL with a lock was redirected to its level before it got here.
  if (url.search === "" && play.levels && play.levels.length > 1)
    return { kind: "pick", levels: play.levels };
  return { kind: "play" };
}
