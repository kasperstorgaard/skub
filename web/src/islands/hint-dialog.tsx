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
import { Lightbulb } from "@/components/icons/lightbulb.ts";
import type { SlideBoard } from "@/game/board.ts";
import {
  getHintView,
  type HintView,
  getNoHintReason,
  isOffTrack,
  type NoHintReason,
  toHint,
} from "@/game/hint.ts";
import type { Board, Move } from "@/game/types.ts";
import {
  decodeStateOrEmpty,
  getHintCloseHref,
  getHintResultHref,
  isHintNone,
  isSameBoard,
  getResetHref,
} from "@/game/url.ts";
import { solveInWorker } from "@/lib/solver-client.ts";

// How long the searching state holds. The solver answers faster, so it's
// reading time for a state that would otherwise flash past. Coupled to the
// searching copy, which is written for a pause this long: change both or neither.
const MIN_THINK_MS = 3000;

type Props = {
  href: Signal<string>;
  /** The hint cookie is set: the hint was asked for. */
  used: boolean;
  /** The Get a hint form's route, for a dialog opened without asking. */
  action: string;
  /** The board the moves start from, and after them: what the solver runs on. */
  start: SlideBoard;
  board: Board;
  /** The moves played up to the cursor. */
  moves: Move[];
  minMoves: number;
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

/**
 * Runs the solver once the dialog is searching, then puts the hinted move in
 * the URL. Closing the dialog unmounts it, which cancels the Worker.
 */
function useSearch(
  searching: boolean,
  {
    href,
    board,
    moves,
    minMoves,
  }: Pick<Props, "href" | "board" | "moves" | "minMoves">,
) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!searching) return;

    const asked = href.value;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const minThink = new Promise((resolve) => {
      timer = setTimeout(resolve, MIN_THINK_MS);
    });

    const search = async () => {
      try {
        const [solution] = await Promise.all([
          solveInWorker(board, controller.signal),
          minThink,
        ]);
        // Closed, or played on, while it was thinking: the hint isn't for this board
        if (controller.signal.aborted || !isSameBoard(asked, href.value))
          return;
        const hint = toHint(solution, moves.length, minMoves);
        if (!hint) return setFailed(true);

        const { move, remaining: left } = hint;
        replaceLocation(href, getHintResultHref(href.value, { move, left }));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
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
    <a href={closeHref} className={className} onClick={close}>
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

/** For a dialog opened without asking: the hint is only spent by posting this form. */
function Ask({
  action,
  href,
  ...close
}: CloseProps & { action: string; href: string }) {
  return (
    <form method="post" action={action} className="contents">
      <Body>
        <Heading>Want a hint?</Heading>
        <p>You get one hint per puzzle.</p>
      </Body>
      <HintFields href={href} />
      <DialogActions
        dismiss={
          <CloseLink {...close} className={DISMISS}>
            Not now
          </CloseLink>
        }
      >
        <button type="submit" className="btn">
          <Icon icon={Lightbulb} />
          Get a hint
        </button>
      </DialogActions>
    </form>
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
  if (view === "ask") {
    return <Ask {...close} action={props.action} href={href.value} />;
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
  const { href, used, start, moves } = props;
  const { hint } = decodeStateOrEmpty(href.value);
  const noHint =
    getNoHintReason(start, moves) ??
    (isHintNone(href.value) ? "unsolved" : undefined);
  const failed = useSearch(used && !hint && !noHint, props);
  const view = getHintView({ hasHint: !!hint, used, noHint, failed });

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
