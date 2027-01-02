// oxlint-disable max-lines-per-function -- ported from deno/ as is
import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Play } from "@/components/icons/play.ts";
import { Stars } from "@/components/stars.tsx";
import { Thumbnail } from "@/components/thumbnail.tsx";
import { encodeBoard } from "@/game/board.ts";
import { emptyScore, type Score } from "@/game/score.ts";
import type { Puzzle } from "@/game/types.ts";
import { getBoardTransitionName } from "@/lib/board-transition.ts";

type ArchiveCardProps = {
  puzzle: Puzzle;
  /** The player's solution score on the puzzle. */
  score?: Score;
  showPlay?: boolean;
  /** `lg` for a card standing on its own, e.g. the calendar's selected day. */
  size?: "md" | "lg";
  /**
   * An empty box carrying the encoded board instead of the drawing, for a
   * script to draw it in when it nears view.
   */
  deferThumbnail?: boolean;
};

/**
 * A clickable puzzle card: the board's drawing, the earned stars in the top
 * right, and the name under it.
 */
export function ArchiveCard({
  puzzle,
  score = emptyScore,
  showPlay,
  size = "md",
  deferThumbnail,
}: ArchiveCardProps) {
  const boardStyle = {
    viewTransitionName: getBoardTransitionName(puzzle.slug),
  };

  return (
    <a
      href={`/puzzles/${puzzle.slug}`}
      class="archive-card group flex flex-col gap-2 text-text-1 no-underline"
    >
      <div
        class={clsx(
          "archive-card-thumb relative flex border-2 border-link rounded-1",
          "group-hover:filter-[lighten(1.3)] transition-colors",
        )}
      >
        {deferThumbnail ? (
          <div
            data-board={encodeBoard(puzzle.board).join(",")}
            className="basis-0 grow aspect-square"
            style={boardStyle}
          />
        ) : (
          <Thumbnail
            board={puzzle.board}
            className="basis-0 grow aspect-square h-full"
            style={boardStyle}
          />
        )}

        {showPlay && (
          <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Icon
              icon={Play}
              className="text-[4rem] lg:text-[5rem] text-link opacity-50 group-hover:opacity-90 transition-opacity"
            />
          </div>
        )}

        <Stars
          score={score}
          className={clsx(
            "absolute top-0 right-0 p-2 py-2.5",
            size === "lg" ? "text-5" : "text-4",
          )}
        />
      </div>

      {/* The number joins the lead, so the name stands alone */}
      <div className="flex flex-col">
        {puzzle.number && (
          <span
            className={clsx(
              "archive-card-tagline [font-weight:300] leading-tight text-text-2",
              size === "lg" ? "text-3" : "type-meta",
              "group-hover:text-current",
            )}
          >
            #{puzzle.number}
          </span>
        )}
        <span
          className={
            size === "lg" ? "text-5 font-3 leading-flat" : "type-title"
          }
        >
          {puzzle.name}
        </span>
      </div>
    </a>
  );
}
