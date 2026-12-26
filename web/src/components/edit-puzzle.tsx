import { Cta } from "@/components/cta.tsx";
import { Icon } from "@/components/icon.tsx";
import { PencilSimple } from "@/components/icons/pencil-simple.ts";

/** Dev only: copies an unreleased puzzle into the editor. */
export function EditPuzzle({ slug }: { slug: string }) {
  return (
    <Cta kind="secondary">
      <form method="post" action={`/puzzles/${slug}/clone`}>
        <button type="submit" className="btn" data-variant="quiet">
          <Icon icon={PencilSimple} /> Edit
        </button>
      </form>
    </Cta>
  );
}
