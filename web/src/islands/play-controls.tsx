import type { Signal } from "@preact/signals";
import { clsx } from "clsx/lite";
import { useEffect, useState } from "preact/hooks";

import { useGameShortcuts } from "@/client/keyboard.ts";
import { FlashSwitch } from "@/components/flash-switch.tsx";
import { Icon } from "@/components/icon.tsx";
import { ArrowArcLeft } from "@/components/icons/arrow-arc-left.ts";
import { ArrowArcRight } from "@/components/icons/arrow-arc-right.ts";
import { ArrowCounterClockwise } from "@/components/icons/arrow-counter-clockwise.ts";
import { Lightbulb } from "@/components/icons/lightbulb.ts";
import { KeyHint } from "@/components/key-hint.tsx";
import { Toolbar } from "@/components/toolbar.tsx";
import {
  decodeStateOrEmpty,
  getFlashDialogHref,
  getFlashHref,
  getRedoHref,
  getResetHref,
  getUndoHref,
} from "@/game/url.ts";

type PlayControlsProps = {
  href: Signal<string>;
  /** With JS the links play in place: it gets each link's href instead of a navigation. */
  onNavigate: (href: string) => void;
  /** The Flash switch, for puzzles that have a Flash start. */
  flash?: {
    isOn: boolean;
    /** The Flash dialog was answered before, so the switch skips it. */
    isExplained: boolean;
  };
  /** The hint tool: a form post, which works without JS (the server solves it). */
  hint?: {
    /** The hint route the form posts to. */
    action: string;
    /** The puzzle's hint is spent. */
    used: boolean;
    /** Nothing to hint from here: solved, or a piece circling between portals. */
    disabled: boolean;
  };
  className?: string;
};

// A toolbar button holds a glyph; tools that can be off fade out
const TOOL = clsx(
  "flex items-center justify-center p-1.5 bg-transparent border-2 border-link rounded-2 text-text-1 max-lg:aspect-square",
  "aria-disabled:opacity-40",
);

type ToolProps = {
  href: string;
  label: string;
  icon: string;
  keys: string;
  disabled?: boolean;
  onNavigate: (href: string) => void;
};

function Tool({ href, label, icon, keys, disabled, onNavigate }: ToolProps) {
  return (
    <>
      <a
        href={href}
        className={TOOL}
        aria-disabled={disabled ? true : undefined}
        aria-label={label}
        title={label}
        onClick={(event) => {
          event.preventDefault();
          onNavigate(href);
        }}
      >
        <Icon icon={icon} className="text-[1.25rem] max-lg:text-[2rem]" />
      </a>
      <KeyHint>{keys}</KeyHint>
    </>
  );
}

/** False on the server and until hydrated: what JS adds over the no-JS page. */
function useIsHydrated() {
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => setIsHydrated(true), []);
  return isHydrated;
}

/** The board the hint is for, and the `client` field once hydrated: the Worker solves, not the server. */
function HintFields({ href }: { href: string }) {
  const { searchParams } = new URL(href);
  const moves = searchParams.get("moves");
  const cursor = searchParams.get("cursor");
  const isHydrated = useIsHydrated();

  return (
    <>
      {moves && <input type="hidden" name="moves" value={moves} />}
      {cursor && <input type="hidden" name="cursor" value={cursor} />}
      {isHydrated && <input type="hidden" name="client" value="1" />}
    </>
  );
}

function HintTool({
  href,
  action,
  used,
  disabled,
}: { href: string } & NonNullable<PlayControlsProps["hint"]>) {
  const label = used ? "Hint used" : "Get a hint";
  const off = used || disabled;

  return (
    <>
      <form method="post" action={action} className="contents">
        <HintFields href={href} />
        <button
          type="submit"
          className={TOOL}
          disabled={off}
          aria-disabled={off ? true : undefined}
          aria-label={label}
          title={label}
        >
          <span className="relative grid place-items-center">
            <Icon
              icon={Lightbulb}
              className="text-[1.25rem] max-lg:text-[2rem]"
            />
            {used && (
              <span
                aria-hidden="true"
                className={clsx(
                  "absolute inset-0 pointer-events-none",
                  // A 2px line from bottom-left to top-right
                  "[background:linear-gradient(to_bottom_right,transparent_calc(50%-1px),currentColor_calc(50%-1px)_calc(50%+1px),transparent_calc(50%+1px))]",
                )}
              />
            )}
          </span>
        </button>
      </form>
      {/* No key yet: the hint column stays empty */}
      <span aria-hidden="true" className="max-lg:hidden" />
    </>
  );
}

function FlashTool({
  href,
  isOn,
  isExplained,
}: {
  href: string;
  isOn: boolean;
  isExplained: boolean;
}) {
  return (
    <>
      <FlashSwitch
        action={getFlashHref(href)}
        dialogHref={getFlashDialogHref(href)}
        isOn={isOn}
        isExplained={isExplained}
        className={clsx(TOOL, "text-text-2")}
        iconClassName="text-[1.25rem] max-lg:text-[2rem]"
      />
      {/* Flash has no key: the hint column stays empty */}
      <span aria-hidden="true" className="max-lg:hidden" />
    </>
  );
}

// Not a control. Desktop only; touch swipes.
function ArrowKeysHint() {
  return (
    <p
      className={clsx(
        "not-lg:hidden col-span-2 row-span-2 self-start mt-1 w-[150%] text-balance",
        "font-mono text-0 leading-tight text-text-1",
      )}
    >
      optional: use arrow keys and TAB to move
    </p>
  );
}

/** Beside the board: undo, redo and start over, and how to move. */
export function PlayControls({
  href,
  onNavigate,
  flash,
  hint,
  className,
}: PlayControlsProps) {
  const state = decodeStateOrEmpty(href.value);
  const undo = getUndoHref(href.value, state);
  const redo = getRedoHref(href.value, state);
  const reset = getResetHref(href.value);

  useGameShortcuts({
    onUndo: () => onNavigate(undo),
    onRedo: () => onNavigate(redo),
    onReset: () => onNavigate(reset),
  });

  return (
    <Toolbar size="lg" className={clsx("print:hidden", className)}>
      <Tool
        href={undo}
        label="Undo"
        icon={ArrowArcLeft}
        keys="U"
        disabled={!state.cursor}
        onNavigate={onNavigate}
      />
      <Tool
        href={redo}
        label="Redo"
        icon={ArrowArcRight}
        keys="R"
        disabled={state.cursor == null || state.cursor === state.moves.length}
        onNavigate={onNavigate}
      />
      {hint && <HintTool href={href.value} {...hint} />}
      <Tool
        href={reset}
        label="Start over"
        icon={ArrowCounterClockwise}
        keys="⇧U"
        onNavigate={onNavigate}
      />
      {flash && <FlashTool href={href.value} {...flash} />}
      <ArrowKeysHint />
    </Toolbar>
  );
}
