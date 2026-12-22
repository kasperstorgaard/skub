import { Icon } from "@/components/icon.tsx";
import { PencilSimple } from "@/components/icons/pencil-simple.ts";

/** Dev only: copies an unreleased puzzle into the editor. */
export function EditPuzzle({ slug }: { slug: string }) {
  return (
    <form
      method="post"
      action={`/puzzles/${slug}/clone`}
      className="flex justify-center mt-fl-2 print:hidden"
    >
      <button type="submit" className="btn">
        <Icon icon={PencilSimple} /> Edit
      </button>
    </form>
  );
}
