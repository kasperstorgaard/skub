import { clsx } from "clsx/lite";

import { Stars } from "@/components/stars.tsx";
import { Thumbnail } from "@/components/thumbnail.tsx";
import type { Region } from "@/game/region.ts";
import { emptyScore, type Score } from "@/game/score.ts";
import type { Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Pick<Puzzle, "slug" | "name" | "number" | "board">;
  /** The player's solution score on the puzzle. */
  score?: Score;
  /** The viewer's, for their pioneer mark. */
  region?: Region;
  tagline?: string;
  className?: string;
};

/**
 * A clickable puzzle: its board drawn small, the earned stars in the top
 * right, and the lead (tagline and number) over the name.
 */
export function PuzzleCard({
  puzzle,
  score = emptyScore,
  region,
  tagline,
  className,
}: Props) {
  const lead = [tagline, puzzle.number && `#${puzzle.number}`]
    .filter(Boolean)
    .join(" ");

  return (
    <a
      href={`/puzzles/${puzzle.slug}`}
      className={clsx(
        "puzzle-card group flex flex-col gap-2 text-text-1 no-underline",
        className,
      )}
    >
      <div className="puzzle-card-thumb relative flex border-2 border-link rounded-1 group-hover:filter-[lighten(1.3)] transition-colors">
        <Thumbnail
          board={puzzle.board}
          className="basis-0 grow aspect-square h-full"
        />
        <Stars
          score={score}
          region={region}
          className="absolute top-0 right-0 p-2 py-2.5 text-4"
        />
      </div>

      <div className="flex flex-col">
        {lead && (
          <span className="type-meta [font-weight:300] leading-tight text-text-2 group-hover:text-current">
            {lead}
          </span>
        )}
        <span className="type-title">{puzzle.name}</span>
      </div>
    </a>
  );
}
