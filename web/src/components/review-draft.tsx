import { Icon } from "@/components/icon.tsx";
import { Star } from "@/components/icons/star.ts";
import { formatPuzzle } from "@/game/formatter.ts";
import type { Puzzle } from "@/game/types.ts";

/** Dev only: sends the draft to review as a candidate. */
export function ReviewDraft({ puzzle }: { puzzle: Puzzle }) {
  // A board mid-build may not be writable yet: it can't be reviewed.
  let markdown: string | undefined;
  try {
    markdown = formatPuzzle(puzzle);
  } catch {
    markdown = undefined;
  }

  return (
    <form method="post" action="/candidates/review" className="contents">
      <input type="hidden" name="markdown" value={markdown ?? ""} />
      <button
        type="submit"
        className="btn"
        data-variant="quiet"
        disabled={markdown == null}
      >
        <Icon icon={Star} /> Review
      </button>
    </form>
  );
}
