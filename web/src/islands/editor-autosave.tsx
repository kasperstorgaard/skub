import { type Signal, useSignalEffect } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";

import { formatPuzzle } from "@/game/formatter.ts";
import type { Puzzle } from "@/game/types.ts";
import { submitForm } from "@/lib/submit-form.ts";

type Props = { puzzle: Signal<Puzzle> };

const DEBOUNCE_MS = 600;

/** Saves the draft a beat after each change; renders nothing. */
export function EditorAutosave({ puzzle }: Props) {
  // What is stored, or loaded: saving it again would change nothing.
  const stored = useRef<string>();
  stored.current ??= tryFormat(puzzle.value);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  useSignalEffect(() => {
    const value = puzzle.value;
    clearTimeout(timer.current);

    timer.current = setTimeout(async () => {
      const markdown = tryFormat(value);
      if (markdown == null || markdown === stored.current) return;
      stored.current = markdown;

      try {
        const form = new FormData();
        form.set("markdown", markdown);
        await submitForm("/puzzles/build", form);
      } catch {
        // Best effort: the next change saves again.
      }
    }, DEBOUNCE_MS);
  });

  return null;
}

// A board mid-build may not be writable yet: it just isn't saved.
function tryFormat(puzzle: Puzzle) {
  try {
    return formatPuzzle(puzzle);
  } catch {
    return undefined;
  }
}
