import type { Signal } from "@preact/signals";
import { useSignalEffect } from "@preact/signals";
import { useRef } from "preact/hooks";

import { useDebouncedCallback } from "#/client/use-debounced-callback.ts";
import { formatPuzzle } from "#/game/formatter.ts";
import type { Puzzle } from "#/game/types.ts";

type Props = { puzzle: Signal<Puzzle> };

const DEBOUNCE_MS = 600;

export function EditorAutosave({ puzzle }: Props) {
  // What is stored, or loaded: saving it again would change nothing.
  const stored = useRef<string>();
  stored.current ??= tryFormat(puzzle.value);

  const save = useDebouncedCallback(async (value: Puzzle) => {
    const markdown = tryFormat(value);
    if (markdown == null || markdown === stored.current) return;
    stored.current = markdown;

    try {
      await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown }),
      });
    } catch {
      // silently fail — autosave is best-effort
    }
  }, DEBOUNCE_MS);

  useSignalEffect(() => save(puzzle.value));

  return null;
}

function tryFormat(puzzle: Puzzle) {
  try {
    return formatPuzzle(puzzle);
  } catch {
    return undefined;
  }
}
