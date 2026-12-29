import type { Signal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";

import { replaceLocation } from "@/client/location.ts";
import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { HintFields } from "@/components/hint-fields.tsx";
import { Icon } from "@/components/icon.tsx";
import { ArrowCounterClockwise } from "@/components/icons/arrow-counter-clockwise.ts";
import { getHintForm } from "@/game/actions/hint.ts";
import type { SlideBoard } from "@/game/board.ts";
import {
  getHintView,
  type HintView,
  getNoHintReason,
  isNoHintError,
  isOffTrack,
  type NoHintReason,
  toHint,
} from "@/game/hint.ts";
import { encodeMove } from "@/game/strings.ts";
import type { Board, Move } from "@/game/types.ts";
import {
  decodeStateOrEmpty,
  getHintCloseHref,
  getHintNoneHref,
  getHintResultHref,
  isHintNone,
  isSameBoard,
  getResetHref,
} from "@/game/url.ts";
import { solveInWorker, SolveFailed } from "@/lib/solver-client.ts";
import { submitForm } from "@/lib/submit-form.ts";

// How long the searching state holds at least. Most solves answer faster, so it's
// reading time for a state that would otherwise flash past. Coupled to the
// searching copy, which is written for a pause this long: change both or neither.
const MIN_THINK_MS = 3000;

type Props = {
  href: Signal<string>;
  /** The hint route: no-JS forms post here, and a found hint is posted to spend it. */
  action: string;
  /** Set once a hint is found and spent; absent in dev, which has no hint limit. */
  hintUsed?: Signal<boolean>;
  /** The board the moves start from, and after them: what the solver runs on. */
  start: SlideBoard;
  board: Board;
  /** The moves played up to the cursor. */
  moves: Move[];
  minMoves: number;
  /** The hint the puzzle already holds: nothing is solved. */
  known?: Found;
  /** Hide the optimal move count when the player hasn't solved this puzzle before. */
  hideMinMoves?: boolean;
  /** With JS the links play in place: it gets each link's href instead of a navigation. */
  onNavigate: (href: string) => void;
};

const NO_HINT_COPY: Record<NoHintReason, string> = {
  "no-puck": "There's no puck left to move.",
  looped: "A piece is circling between portals. Undo to get it out.",
  unsolved: "No short way turned up from this position.",
};

type Found = { move: Move; left: number };

type Outcome =
  | { type: "hint"; hint: Found }
  | { type: "none" }
  | { type: "failed" };

/** The known hint, else a Worker solve: out of budget or time is "none", a crash "failed". */
async function findHint(
  {
    board,
    moves,
    minMoves,
    known,
  }: Pick<Props, "board" | "moves" | "minMoves" | "known">,
  signal: AbortSignal,
  minThink: Promise<unknown>,
): Promise<Outcome> {
  if (known) {
    await minThink;
    return { type: "hint", hint: known };
  }
  try {
    const [solution] = await Promise.all([
      solveInWorker(board, { signal }),
      minThink,
    ]);
    const hint = toHint(solution, moves.length, minMoves);
    return hint
      ? { type: "hint", hint: { move: hint.move, left: hint.remaining } }
      : { type: "none" };
  } catch (error) {
    const gaveUp = error instanceof SolveFailed && isNoHintError(error.reason);
    return { type: gaveUp ? "none" : "failed" };
  }
}

/** Posts the spend with the hint found, kept on the device until it is sent. */
async function spendHint(action: string, asked: string, hint: Found) {
  const { searchParams } = new URL(asked);
  const form = getHintForm({
    moves: searchParams.get("moves"),
    cursor: searchParams.get("cursor"),
    hint: { move: encodeMove(hint.move), left: String(hint.left) },
  });
  try {
    await submitForm(action, form, { queue: true });
  } catch {
    // Swallowed: the hint shows regardless
  }
}

/**
 * Runs the solver once the dialog is searching. A hint found is put in the URL
 * and spent by posting it; none found is put in the URL, unspent.
 * Closing the dialog unmounts it, which cancels the Worker.
 */
function useSearch(
  searching: boolean,
  props: Pick<
    Props,
    "href" | "action" | "board" | "moves" | "minMoves" | "known" | "hintUsed"
  >,
) {
  const { href, action, hintUsed } = props;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!searching) return;

    const asked = href.value;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const minThink = new Promise((resolve) => {
      timer = setTimeout(resolve, MIN_THINK_MS);
    });
    // Closed, or played on, while it was thinking: the answer isn't for this board
    const isStale = () =>
      controller.signal.aborted || !isSameBoard(asked, href.value);

    const search = async () => {
      const outcome = await findHint(props, controller.signal, minThink);
      if (isStale()) return;
      if (outcome.type === "failed") return setFailed(true);
      if (outcome.type === "none")
        return replaceLocation(href, getHintNoneHref(href.value));

      const { hint } = outcome;
      replaceLocation(href, getHintResultHref(href.value, hint));
      if (hintUsed) hintUsed.value = true;
      // Last: a tunnel holds it up
      await spendHint(action, asked, hint);
    };
    search();

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searching]);

  return failed;
}

function Heading({ children }: { children: ComponentChildren }) {
  return <h2 className="text-fl-2 font-semibold text-text-1">{children}</h2>;
}

function Body({ children }: { children: ComponentChildren }) {
  return (
    <div className="flex flex-col gap-fl-2 text-text-2 text-balance">
      {children}
    </div>
  );
}

type CloseProps = { closeHref: string; close: (event: Event) => void };

function CloseLink({
  closeHref,
  close,
  className,
  children,
}: CloseProps & { className: string; children: ComponentChildren }) {
  return (
    <a href={closeHref} className={className} onClick={close} data-offline-ok>
      {children}
    </a>
  );
}

/** A dialog that only says something and closes. */
function Notice({
  title,
  text,
  ...close
}: CloseProps & { title: string; text: string }) {
  return (
    <>
      <Body>
        <Heading>{title}</Heading>
        <p>{text}</p>
      </Body>
      <DialogActions>
        <CloseLink {...close} className="btn">
          Close
        </CloseLink>
      </DialogActions>
    </>
  );
}

function Searching({
  action,
  href,
  ...close
}: CloseProps & { action: string; href: string }) {
  return (
    <>
      <Body>
        <Heading>Finding the shortest path…</Heading>
        <p>
          Crunching the possibilities
          <span className="loading-dots ml-[0.2ch]">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>
        {/* Without JS nothing searches: ask the server, which answers the same */}
        <noscript>
          <form method="post" action={action} className="contents">
            <HintFields href={href} />
            <button type="submit" className="btn">
              Show hint
            </button>
          </form>
        </noscript>
      </Body>
      <DialogActions
        dismiss={
          <CloseLink {...close} className={DISMISS}>
            Cancel
          </CloseLink>
        }
      />
    </>
  );
}

type ResultProps = CloseProps & {
  played: number;
  left: number;
  minMoves: number;
  hideMinMoves?: boolean;
};

function OffTrack({
  played,
  left,
  minMoves,
  hideMinMoves,
  ...close
}: ResultProps) {
  return (
    <>
      <Body>
        <Heading>You've gone a bit off track</Heading>
        <p>
          {hideMinMoves
            ? "You can still solve the puzzle, but there are much shorter paths."
            : `You can still solve the puzzle, but you'll need ${played + left} moves total (optimal is ${minMoves})`}
        </p>
        <p>The next move is highlighted on the board</p>
      </Body>
      <DialogActions
        dismiss={
          <CloseLink {...close} className={DISMISS}>
            Keep going
          </CloseLink>
        }
      >
        <a href={getResetHref(close.closeHref)} className="btn">
          <Icon icon={ArrowCounterClockwise} />
          Start over
        </a>
      </DialogActions>
    </>
  );
}

function OnTrack({ left, hideMinMoves, ...close }: ResultProps) {
  const to = hideMinMoves
    ? left <= 2
      ? "almost there"
      : "some way to go"
    : `${left} ${left === 1 ? "move" : "moves"} to go`;

  return (
    <>
      <Body>
        <Heading>Found it — {to}</Heading>
        <p>The first move is highlighted, the rest is on you</p>
      </Body>
      <DialogActions>
        <CloseLink {...close} className="btn">
          Got it
        </CloseLink>
      </DialogActions>
    </>
  );
}

const NOTICES = {
  error: {
    title: "No hint this time",
    text: "Couldn't get a hint right now.",
  },
} as const;

type ContentProps = CloseProps & {
  view: HintView;
  props: Props;
  hint?: { left: number };
  noHint?: NoHintReason;
};

function Content({ view, props, hint, noHint, ...close }: ContentProps) {
  const { href, moves, minMoves, hideMinMoves } = props;
  const left = hint?.left ?? 0;
  const result = {
    ...close,
    played: moves.length,
    left,
    minMoves,
    hideMinMoves,
  };

  if (view === "searching") {
    return <Searching {...close} action={props.action} href={href.value} />;
  }
  if (view === "none") {
    const text = noHint ? NO_HINT_COPY[noHint] : "";
    return <Notice {...close} title="No hint from here" text={text} />;
  }
  if (view !== "result") return <Notice {...close} {...NOTICES[view]} />;

  return isOffTrack(moves.length, left, minMoves) ? (
    <OffTrack {...result} />
  ) : (
    <OnTrack {...result} />
  );
}

/** The hint dialog: asks for the hint, searches, and shows the move the URL carries. */
export function HintDialog(props: Props) {
  const { href, start, moves } = props;
  const { hint } = decodeStateOrEmpty(href.value);
  const noHint =
    getNoHintReason(start, moves) ??
    (isHintNone(href.value) ? "unsolved" : undefined);
  const failed = useSearch(!hint && !noHint, props);
  const view = getHintView({ hasHint: !!hint, noHint, failed });

  const closeHref = getHintCloseHref(href.value);
  const close = (event: Event) => {
    event.preventDefault();
    props.onNavigate(closeHref);
  };

  const content = (
    <Content {...{ view, props, hint, noHint, closeHref, close }} />
  );

  return <Dialog>{content}</Dialog>;
}
