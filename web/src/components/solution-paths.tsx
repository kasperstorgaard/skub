import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Play } from "@/components/icons/play.ts";
import { Stars } from "@/components/stars.tsx";
import type { ListedPath, PathSolution } from "@/game/path-list.ts";
import type { Region } from "@/game/region.ts";
import type { Score } from "@/game/score.ts";

/** The word shown for a region, and what it covers. */
const REGION_WORDS: Record<Region, { word: string; covers: string }> = {
  americas: { word: "West", covers: "The Americas" },
  europe_africa: {
    word: "Central",
    covers: "Europe, the Middle East and Africa",
  },
  asia_oceania: { word: "East", covers: "Asia and the Pacific" },
};

type SolutionPathsProps = {
  paths: ListedPath<PathSolution>[];
  /** The viewer's latest path, when it isn't among the shown ones */
  extra: ListedPath<PathSolution> | null;
  viewerId: string;
  /** The puzzle's slug: Watch links to a solution under it */
  slug: string;
};

/** One row per path, a faint line between; the viewer's own path past the rest after a "…". */
export function SolutionPaths({
  paths,
  extra,
  viewerId,
  slug,
}: SolutionPathsProps) {
  return (
    <ol className="grid m-0 p-0 list-none divide-y divide-text-3/10">
      {paths.map((path) => (
        <PathItem
          key={path.canonicalKey}
          path={path}
          viewerId={viewerId}
          slug={slug}
        />
      ))}

      {extra && (
        <>
          <li className="p-0 py-fl-2 text-text-3" aria-hidden="true">
            …
          </li>
          <PathItem path={extra} viewerId={viewerId} slug={slug} />
        </>
      )}
    </ol>
  );
}

type PathItemProps = {
  path: ListedPath<PathSolution>;
  viewerId: string;
  slug: string;
};

/** One path: its moves, the player who claimed it, the ones who found it after, then Watch. */
function PathItem({ path, viewerId, slug }: PathItemProps) {
  const { claimer, others, more, you } = path;

  return (
    <li className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-x-fl-1 p-0 py-fl-2 first:pt-0 last:pb-0">
      <span
        className="text-4 tabular-nums text-text-3"
        title={`${path.moves} moves`}
      >
        {path.moves}
      </span>

      <div className="grid min-w-0">
        <span className="flex items-center gap-2 min-w-0">
          <Name
            name={claimer.name}
            isViewer={claimer.playerId === viewerId}
            className="text-4 font-medium"
          />
          <Stars score={claimer.score} markLast className="shrink-0 text-2" />
          <RegionName score={claimer.score} region={claimer.region} />
        </span>

        {(others.length > 0 || you) && (
          <Followers others={others} you={you} viewerId={viewerId} />
        )}
        {more > 0 && <span className="text-1 text-text-3">+ {more} more</span>}
      </div>

      <a
        href={`/puzzles/${slug}/solutions/${claimer.id}`}
        className="flex items-center justify-center self-start aspect-square p-1.5 bg-transparent border-2 border-link rounded-2 text-text-1"
        aria-label={`Watch ${claimer.name}'s ${path.moves} moves`}
        title="Watch"
      >
        <Icon icon={Play} className="text-[1.25rem]" />
      </a>
    </li>
  );
}

type FollowersProps = Pick<ListedPath<PathSolution>, "others" | "you"> & {
  viewerId: string;
};

/** The players who found a path after its claimer, one a line with their stars. */
function Followers({ others, you, viewerId }: FollowersProps) {
  return (
    <ul className="min-w-0 m-0 p-0 list-none text-1 text-text-3">
      {others.map((solution) => (
        <li key={solution.id} className="flex items-center gap-2 p-0">
          <Name
            name={solution.name}
            isViewer={solution.playerId === viewerId}
            muted
          />
          <Stars score={solution.score} markLast className="shrink-0" />
          <RegionName score={solution.score} region={solution.region} />
        </li>
      ))}
      {you && (
        <li className="flex items-center gap-2 p-0">
          <span className="text-brand">you</span>
          <Stars score={you.score} markLast className="shrink-0" />
          <RegionName score={you.score} region={you.region} />
        </li>
      )}
    </ul>
  );
}

/** A Pathfinder's region, right of its mark; screen readers get what the word covers. */
function RegionName({ score, region }: { score: Score; region?: Region }) {
  if (!score.pioneer || !region) return null;
  const { word, covers } = REGION_WORDS[region];
  return (
    <>
      <span
        className="px-1 py-px text-[0.625rem] leading-none uppercase tracking-wider text-text-3 border border-surface-4 rounded-round"
        title={covers}
        aria-hidden="true"
      >
        {word}
      </span>
      <span className="sr-only">{covers}</span>
    </>
  );
}

type NameProps = {
  name: string;
  isViewer: boolean;
  /** The quieter colour, for the players under a claimer */
  muted?: boolean;
  className?: string;
};

/** A player's name, in the brand colour for the viewer's own. */
function Name({ name, isViewer, muted, className }: NameProps) {
  return (
    <span
      className={clsx(
        "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap",
        isViewer ? "text-brand" : muted ? "text-text-3" : "text-text-1",
        className,
      )}
    >
      {name}
    </span>
  );
}
