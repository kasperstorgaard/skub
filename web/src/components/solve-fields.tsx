import type { Move } from "@/game/types.ts";

/** A solve form's hidden fields. */
export function SolveFields({ id, moves }: { id: string; moves: Move[] }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="moves" value={JSON.stringify(moves)} />
    </>
  );
}
