import { useEffect, useState } from "preact/hooks";

import { Header } from "@/components/header.tsx";
import { PuzzleError } from "@/components/puzzle-error.tsx";
import { PuzzleName } from "@/components/puzzle-name.tsx";
import { TutorialNudge } from "@/components/tutorial-nudge.tsx";
import { getOldLinkHref } from "@/game/old-link.ts";
import { getBoardResult, type PlayerProgress } from "@/game/progress.ts";
import { derivePlayState, getBoardUrl } from "@/game/puzzle-state.ts";
import { getOnboardingLabel } from "@/game/recommendation.ts";
import { getBackLink, getStartOverHref } from "@/game/url.ts";
import { PuzzleRoot } from "@/islands/puzzle-root.tsx";
import {
  getPuzzleFileHref,
  getPuzzleSlug,
  type PuzzleFile,
} from "@/lib/offline.ts";

type OfflinePuzzleProps = {
  name: string | null;
  progress: Pick<PlayerProgress, "progress" | "score" | "levels">;
  tutorialDone: boolean;
  /** Today's puzzle number, on the day the page was fetched. */
  today: number;
  /** Dev has no hint limit. */
  hasHintLimit: boolean;
};

type Found = { slug: string; puzzle: PuzzleFile };

/** The address's puzzle, from its saved file; home when there is none. */
function usePuzzleFile() {
  const [found, setFound] = useState<Found>();

  useEffect(() => {
    const load = async () => {
      const slug = getPuzzleSlug(location.pathname)!;
      const response = await fetch(getPuzzleFileHref(slug));
      if (!response.ok) return location.replace("/");

      const puzzle: PuzzleFile = await response.json();
      const oldLink = getOldLinkHref(new URL(location.href), puzzle);
      if (oldLink) history.replaceState(null, "", oldLink);
      document.title = `${puzzle.name} · Skub`;
      setFound({ slug, puzzle });
    };
    load();
  }, []);

  return found;
}

/** The puzzle page as the browser makes it: the board the address describes. */
function Play({
  slug,
  puzzle,
  name,
  progress,
  tutorialDone,
  hasHintLimit,
}: OfflinePuzzleProps & Found) {
  const url = getBoardUrl(new URL(location.href), puzzle);
  const play = derivePlayState(url, puzzle);
  const lead =
    !puzzle.number && puzzle.onboardingLevel
      ? getOnboardingLabel(puzzle.onboardingLevel)
      : undefined;

  return (
    <PuzzleRoot
      slug={slug}
      name={name}
      href={url.href}
      puzzle={puzzle}
      keepsSolves
      postsRepeats
      {...getBoardResult(slug, progress, { ...play, puzzle })}
      // The hint cookie is the puzzle page's own, out of this page's sight
      hintUsed={false}
      hasHintLimit={hasHintLimit}
      title={
        <h1 className="text-text-1">
          <PuzzleName puzzle={puzzle} lead={lead} />
        </h1>
      }
      nudge={!tutorialDone && <TutorialNudge />}
      error={<PuzzleError href={getStartOverHref(url.href)} />}
    />
  );
}

/**
 * The offline puzzle page: one document for any puzzle URL, so the puzzle
 * comes from the address and everything about it is made in the browser.
 */
export function OfflinePuzzle(props: OfflinePuzzleProps) {
  const found = usePuzzleFile();
  const isToday = found?.puzzle.number === props.today;

  return (
    <>
      <Header
        back={getBackLink(isToday ? null : (found?.puzzle.archiveHref ?? null))}
      />

      {found && <Play {...props} {...found} />}
    </>
  );
}
