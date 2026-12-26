import { clsx } from "clsx/lite";

import {
  getBreakdown,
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
      <span className="text-4 tabular-nums text-text-3">{rank}</span>
      <div className="grid min-w-0">
        <span
          className={clsx(
            "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-4 font-medium",
            isViewer ? "text-brand" : "text-text-1",
          )}
        >
          {getRowName(row.name, isViewer)}
        </span>
        <Breakdown userScore={row.userScore} />
      </div>
      <Points userScore={row.userScore} />
    </li>
  );
}

/** What a player's points are made of, on one line: "10 Solved 4 Perfect". */
function Breakdown({ userScore }: { userScore: UserScore }) {
  return (
    <dl className="flex flex-wrap gap-x-3 m-0 text-1">
      {getBreakdown(userScore).map(({ label, count }) => (
        <div key={label} className="flex gap-1">
          <dd className="m-0 font-semibold tabular-nums text-text-2">
            {formatNumber(count)}
          </dd>
          <dt className="text-text-3">{label}</dt>
        </div>
      ))}
    </dl>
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
