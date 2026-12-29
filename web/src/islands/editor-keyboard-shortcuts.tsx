import type { Signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";

import { useEditor } from "@/client/editor.ts";
import { isKeyIgnored } from "@/client/keyboard.ts";
import type { Position, Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Signal<Puzzle>;
  active?: Position;
  /** Holding Shift turns it on until release. */
  showSolution: Signal<boolean>;
};

/** W cycles the walls, C the corner, P the cell's content, D sets the destination. */
export function EditorKeyboardShortcuts({
  puzzle,
  active,
  showSolution,
}: Props) {
  const tools = useEditor(puzzle, active);
  const editor = useRef(tools);
  editor.current = tools;

  useEffect(() => {
    if (!active) return;

    const onKeyUp = (event: KeyboardEvent) => {
      if (isKeyIgnored(event)) return;
      switch (event.key) {
        case "w":
          return editor.current.cycleWall();
        case "c":
          return editor.current.toggleCorner();
        case "p":
          return editor.current.cycleCell();
        case "d":
          return editor.current.setDestination();
      }
    };

    self.addEventListener("keyup", onKeyUp);
    return () => self.removeEventListener("keyup", onKeyUp);
  }, [active?.x, active?.y]);

  useHoldToShow(showSolution);

  return null;
}

/** Holding Shift shows the solution until release. */
function useHoldToShow(showSolution: Signal<boolean>) {
  useEffect(() => {
    // Only a hold that turned it on turns it off: the switch may have it on.
    let holding = false;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Shift" || showSolution.value) return;
      // A clicked switch keeps focus, and takes no text
      const onSwitch = (event.target as HTMLElement).matches?.(
        "input[type=checkbox]",
      );
      if (!onSwitch && isKeyIgnored(event)) return;

      holding = true;
      showSolution.value = true;
    };

    const release = (event: Event) => {
      if (!holding) return;
      if (event instanceof KeyboardEvent && event.key !== "Shift") return;

      holding = false;
      showSolution.value = false;
    };

    self.addEventListener("keydown", onKeyDown);
    self.addEventListener("keyup", release);
    // Alt-tabbing away mid-hold never delivers the keyup
    self.addEventListener("blur", release);

    return () => {
      self.removeEventListener("keydown", onKeyDown);
      self.removeEventListener("keyup", release);
      self.removeEventListener("blur", release);
    };
  }, [showSolution]);
}
