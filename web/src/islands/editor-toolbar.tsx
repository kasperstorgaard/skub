import type { Signal } from "@preact/signals";
import { clsx } from "clsx/lite";
import { useEffect, useRef, useState } from "preact/hooks";

import { useEditor } from "@/client/editor.ts";
import { Icon } from "@/components/icon.tsx";
import { ArrowClockwise } from "@/components/icons/arrow-clockwise.ts";
import { CaretLeft } from "@/components/icons/caret-left.ts";
import { CaretRight } from "@/components/icons/caret-right.ts";
import { FlipHorizontal } from "@/components/icons/flip-horizontal.ts";
import { FlipVertical } from "@/components/icons/flip-vertical.ts";
import { Joystick } from "@/components/icons/joystick.ts";
import { Trash } from "@/components/icons/trash.ts";
import { X } from "@/components/icons/x.ts";
import { KeyHint } from "@/components/key-hint.tsx";
import { PortalRings } from "@/components/portal-rings.tsx";
import { Toolbar } from "@/components/toolbar.tsx";
import { flipBoard, rotateBoard } from "@/game/board.ts";
import { formatPuzzle } from "@/game/formatter.ts";
import type { Position, Puzzle } from "@/game/types.ts";
import { decodeStateOrEmpty } from "@/game/url.ts";

type EditorToolbarProps = {
  puzzle: Signal<Puzzle>;
  href: Signal<string>;
  onNavigate: (href: string) => void;
  className?: string;
};

// A toolbar button holds a `size-5` glyph; square in the mobile row
const TOOL =
  "flex items-center justify-center p-1.5 bg-transparent border-2 border-link rounded-2 text-text-1 max-lg:aspect-square disabled:opacity-40";

const EMPTY_BOARD = {
  destination: { x: 3, y: 3 },
  pieces: [],
  walls: [],
  holes: [],
  portals: [],
};

/**
 * The editor's tools: the board actions, and the cell tools once a cell is
 * selected. On mobile a carousel of the two inline under the board, on desktop
 * a column beside it showing one at a time.
 */
export function EditorToolbar({
  puzzle,
  href,
  onNavigate,
  className,
}: EditorToolbarProps) {
  const active = decodeStateOrEmpty(href.value).active;
  const isSelected = active != null;
  const { scroller, slide, setSlide, scrollTo } = useSlides(active);

  const deselectHref = (() => {
    const url = new URL(href.value);
    url.searchParams.delete("active");
    return url.href;
  })();

  return (
    <div className={clsx("max-lg:relative max-lg:h-12", className)}>
      <div className="max-lg:absolute max-lg:inset-y-0 max-lg:left-[calc(50%-50vw)] max-lg:w-screen max-lg:overflow-hidden">
        <div
          ref={scroller}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget;
            setSlide(Math.round(scrollLeft / clientWidth));
          }}
          className={clsx(
            "max-lg:grid max-lg:grid-flow-col max-lg:auto-cols-[100%] max-lg:h-full",
            "max-lg:overflow-x-auto max-lg:snap-x max-lg:snap-mandatory no-scrollbar",
            "lg:flex lg:flex-col lg:items-center lg:gap-4",
          )}
        >
          <BoardActions puzzle={puzzle} hidden={isSelected} />
          <CellTools
            puzzle={puzzle}
            active={active}
            deselectHref={deselectHref}
            onNavigate={onNavigate}
          />
        </div>

        <SlideArrow slide={slide} onClick={() => scrollTo(slide ? 0 : 1)} />
      </div>
    </div>
  );
}

/** The mobile carousel: selecting a cell brings the tools, deselecting the board actions. */
function useSlides(active?: Position) {
  const scroller = useRef<HTMLDivElement>(null);
  // The slide in view: 0 board actions, 1 cell tools
  const [slide, setSlide] = useState(0);
  const hasMounted = useRef(false);

  const scrollTo = (index: number, behavior: ScrollBehavior = "smooth") => {
    const element = scroller.current;
    if (!element) return;

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({
      left: index * element.clientWidth,
      behavior: reduce ? "instant" : behavior,
    });
  };

  // Straight there on load
  useEffect(() => {
    const behavior = hasMounted.current ? "smooth" : "instant";
    if (active) scrollTo(1, behavior);
    else if (hasMounted.current) scrollTo(0, behavior);
    hasMounted.current = true;
  }, [active?.x, active?.y]);

  return { scroller, slide, setSlide, scrollTo };
}

// What each board action changes in the puzzle
const BOARD_ACTIONS: {
  label: string;
  icon: string;
  run: (puzzle: Puzzle) => Partial<Puzzle>;
}[] = [
  {
    label: "Rotate 90°",
    icon: ArrowClockwise,
    run: ({ board }) => ({ board: rotateBoard(board, "right") }),
  },
  {
    label: "Mirror horizontally",
    icon: FlipHorizontal,
    run: ({ board }) => ({ board: flipBoard(board, "horizontal") }),
  },
  {
    label: "Mirror vertically",
    icon: FlipVertical,
    run: ({ board }) => ({ board: flipBoard(board, "vertical") }),
  },
  {
    label: "Clear",
    icon: Trash,
    run: () => ({ board: EMPTY_BOARD, minMoves: 0 }),
  },
];

function BoardActions({
  puzzle,
  hidden,
}: {
  puzzle: Signal<Puzzle>;
  hidden: boolean;
}) {
  return (
    <div
      className={clsx(
        "flex items-center justify-center gap-10 max-lg:px-7 max-lg:snap-start",
        "lg:flex-col lg:gap-4",
        hidden && "lg:hidden",
      )}
    >
      <Toolbar>
        {BOARD_ACTIONS.map(({ label, icon, run }) => (
          <button
            type="button"
            className={clsx(TOOL, "lg:col-1")}
            aria-label={label}
            onClick={() => {
              puzzle.value = { ...puzzle.value, ...run(puzzle.value) };
            }}
          >
            <Icon icon={icon} className="text-[1.25rem]" />
          </button>
        ))}
        <PlayDraft puzzle={puzzle} />
      </Toolbar>
    </div>
  );
}

/** Saves first, as autosave may not have caught the last change, then plays the draft. */
function PlayDraft({ puzzle }: { puzzle: Signal<Puzzle> }) {
  // A board mid-build may not be writable yet: it can't be played.
  let markdown: string | undefined;
  try {
    markdown = formatPuzzle(puzzle.value);
  } catch {
    markdown = undefined;
  }

  return (
    <form method="post" action="/puzzles/build/play" className="contents">
      <input type="hidden" name="markdown" value={markdown ?? ""} />
      <button
        type="submit"
        className={clsx(TOOL, "lg:col-1")}
        disabled={markdown == null}
        aria-label="Play"
        title="Play the puzzle"
      >
        <Icon icon={Joystick} className="text-[1.25rem]" />
      </button>
    </form>
  );
}

type CellToolsProps = {
  puzzle: Signal<Puzzle>;
  active?: Position;
  deselectHref: string;
  onNavigate: (href: string) => void;
};

function CellTools({
  puzzle,
  active,
  deselectHref,
  onNavigate,
}: CellToolsProps) {
  return (
    <div
      className={clsx(
        "flex items-center justify-center max-lg:px-7 max-lg:snap-start",
        "lg:flex-col lg:gap-3",
        active == null && "lg:hidden",
      )}
    >
      {/* Desktop: the way back to the board actions */}
      <div className="max-lg:hidden lg:grid lg:grid-cols-[auto_1.5rem] lg:gap-1">
        <a
          href={deselectHref}
          data-offline-ok
          onClick={(event) => {
            event.preventDefault();
            onNavigate(deselectHref);
          }}
          className={clsx(
            "grid place-items-center size-7",
            "rounded-round bg-text-1/10 text-text-2 no-underline",
            "hover:text-text-1",
          )}
          aria-label="Close the cell tools"
          title="Close the cell tools"
        >
          <Icon icon={X} className="text-[1.25rem]" />
        </a>
      </div>

      <CellToolButtons puzzle={puzzle} active={active} />
    </div>
  );
}

function CellToolButtons({
  puzzle,
  active,
}: {
  puzzle: Signal<Puzzle>;
  active?: Position;
}) {
  const tools = useEditor(puzzle, active);
  const disabled = active == null;

  return (
    <Toolbar className="max-lg:w-full">
      <CellTool
        label="Horizontal wall"
        disabled={disabled}
        onClick={() => tools.toggleWall("horizontal")}
      >
        <div className="size-5 border-t-[3px] border-ui-4" />
      </CellTool>

      <CellTool
        label="Vertical wall"
        disabled={disabled}
        onClick={() => tools.toggleWall("vertical")}
      >
        <div className="size-5 border-l-[3px] border-ui-4" />
      </CellTool>

      <KeyHint className="row-[1/3]">W</KeyHint>

      <CellContentTools tools={tools} disabled={disabled} />

      <CellTool
        label="Destination"
        disabled={disabled}
        onClick={tools.setDestination}
      >
        <div className="size-5 border-2 border-ui-1 flex items-center justify-center">
          <Icon icon={X} className="text-ui-1 text-fl-0" />
        </div>
      </CellTool>

      <KeyHint>D</KeyHint>
    </Toolbar>
  );
}

function CellContentTools({
  tools,
  disabled,
}: {
  tools: ReturnType<typeof useEditor>;
  disabled: boolean;
}) {
  return (
    <>
      <CellTool
        label="Blocker"
        disabled={disabled}
        onClick={() => tools.setCellContent("blocker")}
      >
        <div className="size-5 bg-ui-3 rounded-1" />
      </CellTool>

      <CellTool
        label="Puck"
        disabled={disabled}
        onClick={() => tools.setCellContent("puck")}
      >
        <div className="size-5 bg-ui-2 rounded-round" />
      </CellTool>

      <CellTool
        label="Hole"
        disabled={disabled}
        onClick={() => tools.setCellContent("hole")}
      >
        <div className="size-5 bg-hole rounded-1" />
      </CellTool>

      <CellTool
        label="Portal"
        disabled={disabled}
        onClick={() => tools.setCellContent("portal")}
      >
        <div className="size-5 rounded-1 overflow-hidden bg-portal-alt relative">
          <PortalRings compact />
        </div>
      </CellTool>

      {/* The bracket spans the cell buttons it belongs to. */}
      <KeyHint className="row-[3/7]">P</KeyHint>
    </>
  );
}

function CellTool({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: preact.ComponentChildren;
}) {
  return (
    <button
      type="button"
      className={TOOL}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Mobile: points at the other slide, and goes there. */
function SlideArrow({
  slide,
  onClick,
}: {
  slide: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        // 3.5rem wide, centred on the screen's edge: half of it shows.
        "lg:hidden absolute top-1/2 -translate-y-1/2 w-[3.5rem] h-[2.5rem]",
        slide ? "-left-[1.75rem]" : "-right-[1.75rem]",
        "grid place-items-center rounded-2 bg-text-1/10 text-text-2",
        "hover:text-text-1",
      )}
      aria-label={slide ? "Board actions" : "Cell tools"}
      title={slide ? "Board actions" : "Cell tools"}
    >
      <Icon
        icon={slide ? CaretLeft : CaretRight}
        className={clsx(
          "text-[1.25rem]",
          slide ? "translate-x-[0.9rem]" : "-translate-x-[0.9rem]",
        )}
      />
    </button>
  );
}
