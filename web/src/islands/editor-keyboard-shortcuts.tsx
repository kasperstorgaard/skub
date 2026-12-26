import type { Signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";

import { useEditor } from "@/client/editor.ts";
import type { Position, Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Signal<Puzzle>;
  active?: Position;
};

/** W cycles the walls, C the corner, P the cell's content, D sets the destination. */
export function EditorKeyboardShortcuts({ puzzle, active }: Props) {
  const tools = useEditor(puzzle, active);
  const editor = useRef(tools);
  editor.current = tools;

  useEffect(() => {
    if (!active) return;

    const onKeyUp = (event: KeyboardEvent) => {
      if (isTyping(event.target as HTMLElement)) return;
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

  return null;
}

const isTyping = (target: HTMLElement) =>
  target.isContentEditable ||
  target.tagName === "TEXTAREA" ||
  target.tagName === "INPUT";
