import { Icon } from "@/components/icon.tsx";
import { Star } from "@/components/icons/star.ts";

/** Dev only: sends the stored draft to review as a candidate. */
export function ReviewDraft({ markdown }: { markdown: string }) {
  return (
    <form method="post" action="/candidates/review">
      <input type="hidden" name="markdown" value={markdown} />
      <button type="submit" className="btn" data-variant="quiet">
        <Icon icon={Star} /> Review
      </button>
    </form>
  );
}
