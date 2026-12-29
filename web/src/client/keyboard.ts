import { useEffect, useRef } from "preact/hooks";

import type { Direction } from "@/game/types.ts";

/** No board key acts while typing in a field or while a modal dialog is open. */
export function isKeyIgnored({ target }: KeyboardEvent) {
  const field = (target as HTMLElement).closest?.(
    "input, textarea, [contenteditable]",
  );
  return field != null || document.querySelector("dialog:modal") !== null;
}

type UseArrowKeysOptions = {
  isEnabled?: boolean;
  onArrowKey: (direction: Direction) => void;
};

export function useArrowKeys({ isEnabled, onArrowKey }: UseArrowKeysOptions) {
  const onArrowKeyRef = useRef(onArrowKey);
  onArrowKeyRef.current = onArrowKey;

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (isKeyIgnored(event)) return;

      switch (event.key) {
        case "ArrowUp":
          return onArrowKeyRef.current("up");
        case "ArrowRight":
          return onArrowKeyRef.current("right");
        case "ArrowDown":
          return onArrowKeyRef.current("down");
        case "ArrowLeft":
          return onArrowKeyRef.current("left");
      }
    };

    if (isEnabled) {
      globalThis.document.addEventListener("keyup", handler);
    }

    return () => {
      globalThis.document.removeEventListener("keyup", handler);
    };
  }, [isEnabled]);
}

type GameShortcutsOptions = {
  onUndo?: () => void;
  onRedo?: () => void;
  onReset?: () => void;
};

/**
 * Registers keyboard shortcuts for in-game actions.
 * Keys:
 * - u → undo
 * - U → reset
 * - r → redo
 *
 * Shortcuts are suppressed while typing in a field or a modal dialog is open.
 */
export function useGameShortcuts({
  onUndo,
  onRedo,
  onReset,
}: GameShortcutsOptions) {
  const shortcuts = useRef({ onUndo, onRedo, onReset });
  shortcuts.current = { onUndo, onRedo, onReset };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (isKeyIgnored(event)) return;

      switch (event.key) {
        case "u":
          return shortcuts.current.onUndo?.();
        case "U":
          return shortcuts.current.onReset?.();
        case "r":
          return shortcuts.current.onRedo?.();
      }
    };

    globalThis.document.addEventListener("keyup", handler);

    return () => {
      globalThis.document.removeEventListener("keyup", handler);
    };
  }, []);
}
