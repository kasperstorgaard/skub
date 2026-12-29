import type { Signal } from "@preact/signals";
import { clsx } from "clsx/lite";
import { useRef } from "preact/hooks";

import { useGameShortcuts } from "@/client/keyboard.ts";
import { useLiftInert } from "@/client/lift-inert.ts";
import { HintFields } from "@/components/hint-fields.tsx";
import { Icon } from "@/components/icon.tsx";
import { ArrowArcLeft } from "@/components/icons/arrow-arc-left.ts";
import { ArrowArcRight } from "@/components/icons/arrow-arc-right.ts";
import { ArrowCounterClockwise } from "@/components/icons/arrow-counter-clockwise.ts";
import { Lightbulb } from "@/components/icons/lightbulb.ts";
import { PencilSimple } from "@/components/icons/pencil-simple.ts";
import { InertUntilHydrated } from "@/components/inert-until-hydrated.tsx";
import { KeyHint } from "@/components/key-hint.tsx";
import { Toolbar } from "@/components/toolbar.tsx";
import {
  decodeStateOrEmpty,
  getHintOpenHref,
  getRedoHref,
  getResetHref,
  getUndoHref,
} from "@/game/url.ts";

type PlayControlsProps = {
  href: Signal<string>;
  /** With JS the links play in place: it gets each link's href instead of a navigation. */
  onNavigate: (href: string) => void;
  /** The hint tool: a form post, which works without JS (the server solves it); with JS it opens the hint in place. */
  hint?: {
    /** The hint route the form posts to. */
    action: string;
    /** The puzzle's hint is spent. */
    used: boolean;
    /** Nothing to hint from here: solved, or a piece circling between portals. */
    disabled: boolean;
  };
  /** The player's own draft: a way back to the editor, after the other tools. */
  edit?: boolean;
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
        data-offline-ok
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

/** A 2px line from bottom-left to top-right: the tool is spent. */
function StrikeThrough() {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "absolute inset-0 pointer-events-none",
        "[background:linear-gradient(to_bottom_right,transparent_calc(50%-1px),currentColor_calc(50%-1px)_calc(50%+1px),transparent_calc(50%+1px))]",
      )}
    />
  );
}

// The server's small search must not answer a tap the island is about to take
function HintButton({ used, disabled }: { used: boolean; disabled: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useLiftInert(ref);
  const label = used ? "Hint used" : "Get a hint";
  const off = used || disabled;

  return (
    <>
      <button
        ref={ref}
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
          {used && <StrikeThrough />}
        </span>
      </button>
      <InertUntilHydrated />
    </>
  );
}

function HintTool({
  href,
  action,
  used,
  disabled,
  onNavigate,
}: { href: string; onNavigate: (href: string) => void } & NonNullable<
  PlayControlsProps["hint"]
>) {
  return (
    <>
      <form
        method="post"
        action={action}
        className="contents"
        data-offline-ok
        // With JS the dialog's Worker solves, and posts the spend once it finds a hint
        onSubmit={(event) => {
          event.preventDefault();
          onNavigate(getHintOpenHref(href));
        }}
      >
        <HintFields href={href} />
        <HintButton used={used} disabled={disabled} />
      </form>
      {/* No key yet: the hint column stays empty */}
      <span aria-hidden="true" className="max-lg:hidden" />
    </>
  );
}

function EditTool() {
  return (
    <>
      <a
        href="/puzzles/build"
        className={TOOL}
        aria-label="Edit"
        title="Back to editing"
      >
        <Icon
          icon={PencilSimple}
          className="text-[1.25rem] max-lg:text-[2rem]"
        />
      </a>
      {/* No key: the hint column stays empty */}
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
  hint,
  edit,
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
        disabled={state.cursor === state.moves.length}
        onNavigate={onNavigate}
      />
      {hint && <HintTool href={href.value} onNavigate={onNavigate} {...hint} />}
      <Tool
        href={reset}
        label="Start over"
        icon={ArrowCounterClockwise}
        keys="⇧U"
        onNavigate={onNavigate}
      />
      {edit && <EditTool />}
      <ArrowKeysHint />
    </Toolbar>
  );
}
