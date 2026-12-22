import { clsx } from "clsx/lite";

import { Thumbnail } from "@/components/thumbnail.tsx";
import type { Board } from "@/game/types.ts";

type Props = {
  /** The version the card opens: the one that shipped, else the newest. */
  slug: string;
  label: string;
  board: Board;
  versions: number;
  bestRating?: number;
  promotedAs?: string;
  corpus: boolean;
};

/** One board family in the candidate list: its thumbnail, details and name. */
export function CandidateCard({
  slug,
  label,
  board,
  versions,
  bestRating,
  promotedAs,
  corpus,
}: Props) {
  return (
    <a
      href={`/candidates/${slug}`}
      className="puzzle-card group flex flex-col gap-2 text-text-1 no-underline"
    >
      <div
        className={clsx(
          "puzzle-card-thumb relative flex border-2 border-link rounded-1",
          "group-hover:filter-[lighten(1.3)] transition-colors",
        )}
      >
        <Thumbnail
          board={board}
          className="basis-0 grow aspect-square h-full"
        />
        {promotedAs && (
          <span className="absolute bottom-0 right-0 px-3 bg-surface-2 text-1 uppercase tracking-wider">
            {promotedAs}
          </span>
        )}
      </div>

      <div className="flex flex-col">
        <span className="type-meta [font-weight:300] leading-tight text-text-2 group-hover:text-current">
          {[
            bestRating !== undefined && `★ ${bestRating}`,
            versions > 1 && `${versions} versions`,
            corpus && "corpus",
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="type-title">{label}</span>
      </div>
    </a>
  );
}
