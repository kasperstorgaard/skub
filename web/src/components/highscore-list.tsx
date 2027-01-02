import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Star } from "@/components/icons/star.ts";
import { PioneerMark } from "@/components/pioneer-mark.tsx";
import {
  getRowCounts,
  getRowName,
  type PlacedRow,
} from "@/game/highscore-rows.ts";
import { getTotalScore, type UserScore } from "@/game/score.ts";
import { formatNumber } from "@/lib/format.ts";

type HighscoreListProps = {
  rows: PlacedRow[];
  /** The viewer, past the top rows */
  viewerRow: PlacedRow | null;
  viewerId: string;
};

/** One row per player, a faint line between; the viewer past the top after a "…". */
export function HighscoreList({
  rows,
  viewerRow,
  viewerId,
}: HighscoreListProps) {
  return (
    <ol className="grid m-0 p-0 list-none divide-y divide-text-3/10">
      {rows.map((row, index) => (
        <RowItem
          key={row.playerId}
          row={row}
          rank={index + 1}
          isViewer={row.playerId === viewerId}
        />
      ))}

      {viewerRow && (
        <>
          <li className="p-0 py-fl-2 text-text-3" aria-hidden="true">
            …
          </li>
          <RowItem row={viewerRow} rank={viewerRow.rank} isViewer />
        </>
      )}
    </ol>
  );
}

type RowItemProps = {
  row: PlacedRow;
  /** Unknown past the top rows all time */
  rank?: number;
  isViewer: boolean;
};

/** One player: their spot, name over what their points are made of, points. */
function RowItem({ row, rank, isViewer }: RowItemProps) {
  return (
    <li className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-x-fl-1 p-0 py-fl-2 first:pt-0 last:pb-0">
      <span
        className={clsx(
          "text-4 tabular-nums",
          rank && rank <= 3 ? "font-semibold text-text-1" : "text-text-3",
        )}
      >
        {rank}
      </span>
      <div className="grid min-w-0">
        <span
          className={clsx(
            "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-4 font-medium",
            isViewer ? "text-brand" : "text-text-1",
          )}
        >
          {getRowName(row.name, isViewer)}
        </span>
        <Counts userScore={row.userScore} />
      </div>
      <Points userScore={row.userScore} />
    </li>
  );
}

/** What a player's points are made of, on one line: stars, then pioneers. */
function Counts({ userScore }: { userScore: UserScore }) {
  const { stars, pioneers } = getRowCounts(userScore);
  return (
    <div className="flex gap-x-3 text-1 text-text-3">
      <span className="flex items-center gap-1">
        <b className="font-semibold tabular-nums text-text-2">
          {formatNumber(stars)}
        </b>
        <Icon icon={Star} aria-label="Stars" className="text-ui-2" />
      </span>
      {pioneers > 0 && (
        <span className="flex items-center gap-1">
          <b className="font-semibold tabular-nums text-text-2">
            {formatNumber(pioneers)}
          </b>
          <PioneerMark className="text-ui-1" />
        </span>
      )}
    </div>
  );
}

function Points({ userScore }: { userScore: UserScore }) {
  return (
    <span className="text-4 font-semibold text-text-1 tabular-nums text-right">
      {formatNumber(getTotalScore(userScore))}
      <span className="ml-1 text-1 font-normal text-text-3">pts</span>
    </span>
  );
}
