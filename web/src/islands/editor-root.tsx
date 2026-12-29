import { type Signal, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import { useEffect, useMemo, useRef } from "preact/hooks";

import { replaceLocation, useLocation } from "@/client/location.ts";
import { Board } from "@/components/board.tsx";
import { EditableName } from "@/components/editable-name.tsx";
import { EditorNudge } from "@/components/editor-nudge.tsx";
import { ReviewDraft } from "@/components/review-draft.tsx";
import { SolutionBadge } from "@/components/solution-badge.tsx";
import { SolutionNumbers } from "@/components/solution-numbers.tsx";
import { SolutionUnderlay } from "@/components/solution-underlay.tsx";
import { canSubmit, getSubmitHref } from "@/game/actions/submit.ts";
import { slugify } from "@/game/draft.ts";
import { trackPieces } from "@/game/move-animation.ts";
import { getSolutionSteps, getSolutionStops } from "@/game/solution-path.ts";
import type { SolveState } from "@/game/solver.ts";
import type { Puzzle } from "@/game/types.ts";
import { decodeStateOrEmpty } from "@/game/url.ts";
import { EditorAutosave } from "@/islands/editor-autosave.tsx";
import { EditorKeyboardShortcuts } from "@/islands/editor-keyboard-shortcuts.tsx";
import { type EditorSolution, EditorSolver } from "@/islands/editor-solver.tsx";
import { EditorToolbar } from "@/islands/editor-toolbar.tsx";
import { SubmitDialog } from "@/islands/submit-dialog.tsx";

type EditorRootProps = {
  /** The page's URL: the selected cell is in its query. */
  href: string;
  /** The player's draft, or a blank board. */
  puzzle: Puzzle;
  /** The logged-in player's address, offered as the reply address on submissions. */
  email?: string;
};

/** The page set the board inert until it hydrated: it can act now. */
function useLiftInert() {
  const boardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (boardRef.current) boardRef.current.inert = false;
  }, []);
  return boardRef;
}

/** The solution to draw, only if it was solved for exactly this board: after an edit it points at moved pieces. */
function useSolutionOverlay(
  board: Puzzle["board"],
  solution: EditorSolution | null,
  shown: boolean,
) {
  return useMemo(() => {
    if (solution?.board !== board) return undefined;
    const steps = getSolutionSteps(board, solution.moves);
    const stops = getSolutionStops(steps);
    // Always drawn, so showing it only flips a class
    const className = shown ? "contents" : "hidden";
    return {
      under: (
        <div className={className}>
          <SolutionUnderlay steps={steps} stops={stops} />
        </div>
      ),
      over: (
        <div className={className}>
          <SolutionNumbers stops={stops} />
        </div>
      ),
    };
  }, [board, solution, shown]);
}

function EditorTitle({
  name,
  onChange,
}: {
  name: string;
  onChange: (name: string) => void;
}) {
  return (
    <div className="flex flex-col group">
      <p
        className={clsx(
          "m-0 text-3 [font-weight:300] leading-none text-text-2",
          "group-focus-within:opacity-0 transition-opacity",
        )}
      >
        Build a puzzle
      </p>

      <EditableName
        name={name}
        defaultValue="Untitled"
        className="type-title-lg font-5 leading-none text-text-1"
        onChange={onChange}
      />
    </div>
  );
}

function EditorHeader({
  puzzle,
  solveState,
  showSolution,
}: {
  puzzle: Signal<Puzzle>;
  solveState: Signal<SolveState | undefined>;
  showSolution: Signal<boolean>;
}) {
  return (
    <div className="flex items-end justify-between gap-fl-1 flex-wrap">
      <EditorTitle
        name={puzzle.value.name}
        onChange={(next) => {
          puzzle.value = { ...puzzle.value, name: next, slug: slugify(next) };
        }}
      />

      <SolutionBadge
        minMoves={puzzle.value.minMoves}
        state={solveState.value}
        showSolution={showSolution.value}
        onShowSolution={(show) => {
          showSolution.value = show;
        }}
      />
    </div>
  );
}

type EditorStageProps = {
  puzzle: Signal<Puzzle>;
  href: Signal<string>;
  solveState: Signal<SolveState | undefined>;
  solution: Signal<EditorSolution | null>;
  showSolution: Signal<boolean>;
  onNavigate: (href: string) => void;
};

/** The board, its toolbar and the nudge to send it in. */
function EditorStage({
  puzzle,
  href,
  solveState,
  solution,
  showSolution,
  onNavigate,
}: EditorStageProps) {
  const { board } = puzzle.value;
  const overlay = useSolutionOverlay(board, solution.value, showSolution.value);
  const active = decodeStateOrEmpty(href.value).active;
  const boardRef = useLiftInert();

  return (
    <div className="relative">
      <Board
        editing
        board={board}
        moves={[]}
        pieces={trackPieces(board, [])}
        active={active}
        href={href.value}
        solved={false}
        boardRef={boardRef}
        {...overlay}
        onNavigate={onNavigate}
      />

      <EditorToolbar
        puzzle={puzzle}
        href={href}
        onNavigate={onNavigate}
        className={clsx(
          "max-lg:mt-fl-3",
          "lg:absolute lg:ml-fl-1 lg:left-full lg:top-1/2 lg:-translate-y-1/2",
        )}
      />

      <EditorNudge
        href={
          canSubmit(puzzle.value, solveState.value)
            ? getSubmitHref(href.value, "compose")
            : undefined
        }
        onNavigate={onNavigate}
      />
    </div>
  );
}

/**
 * The one island on the editor page, so the name, board, toolbar and autosave
 * share the draft. The selected cell lives in the URL, as on the puzzle page.
 */
export function EditorRoot(props: EditorRootProps) {
  const puzzle = useSignal(props.puzzle);
  const href = useSignal(props.href);
  const solveState = useSignal<SolveState | undefined>(undefined);
  const solution = useSignal<EditorSolution | null>(null);
  const showSolution = useSignal(false);
  useLocation(href);

  const onNavigate = (next: string) => replaceLocation(href, next);
  const active = decodeStateOrEmpty(href.value).active;

  return (
    <>
      <EditorHeader {...{ puzzle, solveState, showSolution }} />
      <EditorStage
        {...{ puzzle, href, solveState, solution, showSolution, onNavigate }}
      />
      <SubmitDialog {...{ puzzle, href, solveState }} email={props.email} />
      {/* Dev only: Vite drops the branch and the import from production builds */}
      {import.meta.env.DEV && <ReviewDraft puzzle={puzzle.value} />}
      <EditorSolver {...{ puzzle, solveState, solution }} />
      <EditorAutosave puzzle={puzzle} />
      <EditorKeyboardShortcuts {...{ puzzle, active, showSolution }} />
    </>
  );
}
