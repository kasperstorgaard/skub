import { useComputed, useSignal } from "@preact/signals";
import { clsx } from "clsx/lite";
import { useEffect, useRef, useState } from "preact/hooks";

import { CaretRight, Icon, Play } from "#/components/icons.tsx";
import { RangeSlider } from "#/components/range-slider.tsx";
import {
  type BoardRef,
  type BoardRoutes,
  type Margin,
  MARGIN_LABELS,
} from "#/game/comparison.ts";
import { decodeMoves, encodeMoves } from "#/game/strings.ts";
import type { Puzzle } from "#/game/types.ts";
import Board from "#/islands/board.tsx";
import type { EditorSolution } from "#/islands/editor-solver.tsx";

export type CompareSide = {
  ref: BoardRef;
  puzzle: Puzzle;
  routes: BoardRoutes;
};

type Props = {
  a: CompareSide;
  b: CompareSide;
  /** Where the pick is posted; the handler redirects to what comes next. */
  action: string;
  batch: string | null;
  index: number | null;
};

type Side = "a" | "b";

/**
 * Two boards to judge against each other, with their solutions drawn on and
 * replayable, and the margin slider that records the pick. Side by side on
 * wide screens; one at a time on narrow ones, swapped with the A/B toggle.
 *
 * Keys follow the game's: single letters on keyup, ignored while typing.
 * `s` swaps the active side, `p` plays its solution, `n` steps to its next
 * solution, Enter commits the pick.
 */
export default function ComparePair({ a, b, action, batch, index }: Props) {
  const [active, setActive] = useState<Side>("a");
  const [margin, setMargin] = useState<Margin>(0);
  const formRef = useRef<HTMLFormElement>(null);
  // Read by the key handler, which shouldn't wait on an effect to see a swap.
  const activeRef = useRef(active);
  activeRef.current = active;

  // Per side, so the keys reach the board that's in front.
  const controls = useRef<Record<Side, SideControls | null>>({
    a: null,
    b: null,
  });

  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (isTyping(target)) return;
      // A focused button already acted on its own Enter.
      if (event.key === "Enter" && target.tagName === "BUTTON") return;
      switch (event.key) {
        case "s":
          return setActive((side) => side === "a" ? "b" : "a");
        case "p":
          return controls.current[activeRef.current]?.play();
        case "n":
          return controls.current[activeRef.current]?.next();
        case "Enter":
          return formRef.current?.requestSubmit();
      }
    };

    self.addEventListener("keyup", onKeyUp);
    return () => self.removeEventListener("keyup", onKeyUp);
  }, []);

  return (
    <div className="grid gap-fl-3">
      {/* Narrow screens show one board; the toggle says which. */}
      <div className="lg:hidden flex justify-center gap-fl-1">
        {(["a", "b"] as const).map((side) => (
          <button
            key={side}
            type="button"
            className={clsx("btn min-w-[5ch]", active === side && "bg-ui-2")}
            aria-pressed={active === side}
            onClick={() => setActive(side)}
          >
            {side.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-fl-4 justify-items-center">
        {(["a", "b"] as const).map((side) => (
          <CompareBoard
            key={side}
            label={side.toUpperCase()}
            side={side === "a" ? a : b}
            isActive={active === side}
            onActivate={() => setActive(side)}
            register={(value) => (controls.current[side] = value)}
          />
        ))}
      </div>

      <form
        ref={formRef}
        method="post"
        action={action}
        className="grid gap-fl-2 w-full max-w-md mx-auto"
      >
        <input type="hidden" name="a" value={a.ref} />
        <input type="hidden" name="b" value={b.ref} />
        {batch && <input type="hidden" name="batch" value={batch} />}
        {index != null && <input type="hidden" name="i" value={index} />}

        <RangeSlider
          label="Which is the better puzzle?"
          name="margin"
          value={margin}
          min={-2}
          max={2}
          step={1}
          format={(value) => MARGIN_LABELS[value as Margin]}
          onChange={(value) => setMargin(value as Margin)}
        />
        <div className="flex justify-between text-0 text-text-2">
          <span>A much better</span>
          <span>equal</span>
          <span>B much better</span>
        </div>

        <div className="flex justify-end gap-fl-1">
          <button type="submit" name="skip" value="1" className="btn">
            Skip
          </button>
          <button type="submit" className="btn bg-ui-2">Next</button>
        </div>
      </form>
    </div>
  );
}

type SideControls = { play: () => void; next: () => void };

type CompareBoardProps = {
  label: string;
  side: CompareSide;
  isActive: boolean;
  onActivate: () => void;
  register: (controls: SideControls) => void;
};

/** One side: the board, its routes drawn on, and play / next route. */
function CompareBoard(
  { label, side, isActive, onActivate, register }: CompareBoardProps,
) {
  const routes = [...side.routes.optimal, ...side.routes.near];
  const routeIndex = useSignal(0);
  // Replay only animates on mount, so each play remounts the board.
  const [playCount, setPlayCount] = useState(0);

  const puzzle = useSignal(side.puzzle);
  const href = useSignal(DETACHED_HREF);
  const mode = useSignal<"readonly" | "replay">("readonly");
  const showSolution = useSignal(true);

  // The overlay is drawn only for the exact board object it was solved for.
  const solution = useComputed<EditorSolution | null>(() =>
    routes.length
      ? {
        board: puzzle.value.board,
        moves: decodeMoves(routes[routeIndex.value]),
      }
      : null
  );
  const moves = solution.value?.moves ?? [];

  const play = () => {
    if (!moves.length) return;
    href.value = `${DETACHED_HREF}?moves=${encodeMoves(moves)}`;
    mode.value = "replay";
    setPlayCount((count) => count + 1);
  };

  const next = () => {
    if (routes.length < 2) return;
    href.value = DETACHED_HREF;
    mode.value = "readonly";
    routeIndex.value = (routeIndex.value + 1) % routes.length;
  };

  register({ play, next });

  const isNear = routeIndex.value >= side.routes.optimal.length;

  return (
    <section
      className={clsx(
        "grid gap-fl-1 justify-items-center",
        !isActive && "max-lg:hidden",
      )}
      onPointerDown={onActivate}
    >
      <h2
        className={clsx(
          "text-2 font-semibold",
          isActive ? "text-text-1" : "text-text-2",
        )}
      >
        {label}
        <span className="ml-fl-1 font-normal text-text-2">
          {side.puzzle.name} · {side.routes.minMoves} moves
        </span>
      </h2>

      <Board
        key={playCount}
        puzzle={puzzle}
        href={href}
        mode={mode}
        solution={solution}
        showSolution={showSolution}
        isDetached
      />

      <div className="flex items-center gap-fl-1 text-1 text-text-2">
        <button
          type="button"
          className="icon-btn"
          aria-label="Play solution"
          onClick={play}
          disabled={!moves.length}
        >
          <Icon icon={Play} />
        </button>
        <span className="tabular-nums">
          {routes.length
            ? `${routeIndex.value + 1}/${routes.length}${isNear ? " (+1)" : ""}`
            : "no routes"}
        </span>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next solution"
          onClick={next}
          disabled={routes.length < 2}
        >
          <Icon icon={CaretRight} />
        </button>
      </div>
    </section>
  );
}

/** Never navigated to: only a base for the board's own move state. */
const DETACHED_HREF = "http://compare.local/";

const isTyping = (target: HTMLElement) =>
  target.isContentEditable || target.tagName === "TEXTAREA" ||
  (target.tagName === "INPUT" &&
    !["checkbox", "range", "hidden"].includes(
      (target as HTMLInputElement).type,
    ));
