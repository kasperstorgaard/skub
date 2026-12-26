import type { VNode } from "preact";
import { useEffect, useState } from "preact/hooks";

import { Header } from "@/components/header.tsx";
import type { NameSubmitEvent } from "@/components/name-dialog.tsx";
import { PuzzleError } from "@/components/puzzle-error.tsx";
import { PuzzleName } from "@/components/puzzle-name.tsx";
import { TutorialNudge } from "@/components/tutorial-nudge.tsx";
import { getOldLinkHref } from "@/game/old-link.ts";
import { getBoardResult, type PlayerProgress } from "@/game/progress.ts";
import {
  derivePlayState,
  getBoardUrl,
  type PlayState,
} from "@/game/puzzle-state.ts";
import { getOnboardingLabel } from "@/game/recommendation.ts";
import { getBackLink, getStartOverHref } from "@/game/url.ts";
import { PuzzleRoot } from "@/islands/puzzle-root.tsx";
import { showQueued } from "@/islands/show-queued.tsx";
import {
  getPuzzleFileHref,
  getPuzzleSlug,
  type PuzzleFile,
} from "@/lib/offline.ts";
import { submitForm } from "@/lib/submit-form.ts";

type OfflinePuzzleProps = {
  name: string | null;
  progress: Pick<PlayerProgress, "progress" | "score" | "levels">;
  tutorialDone: boolean;
  /** Today's puzzle number, on the day the page was fetched. */
  today: number;
  /** Dev has no hint limit. */
  hasHintLimit: boolean;
};

type Found = { slug: string; puzzle: PuzzleFile; name: string | null };

/** The first name waiting to be sent: the one the server will keep. */
async function readWaitingName() {
  try {
    const { readOutbox } = await import("@/lib/outbox.ts");
    const entry = (await readOutbox()).find(({ fields }) => fields.name);
    return entry?.fields.name ?? null;
  } catch {
    return null;
  }
}

/**
 * The address's puzzle, from its saved file (home when there is none), and the
 * player's name, which may still be waiting on the device.
 */
function usePuzzleFile(playerName: string | null) {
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
      const name = playerName ?? (await readWaitingName());
      setFound({ slug, puzzle, name });
    };
    load();
  }, []);

  return found;
}

/**
 * Sends the name form. Its dialog when the solve stays on the device; nothing
 * when the page is leaving. Throws when the save fails.
 */
async function saveNamed(
  form: HTMLFormElement,
  solve: Parameters<typeof showQueued>[0],
) {
  const result = await submitForm(
    form.getAttribute("action")!,
    new FormData(form),
    { queue: true },
  );
  if (result.kind === "queued") {
    return await showQueued(solve, result.answered);
  }

  location.replace(result.href);
}

/**
 * A board that arrives solved asks a player without a name for one, as the
 * server's page does, and keeps the solve on the device with it.
 */
function NameForm({
  url,
  slug,
  name,
  play,
  backHref,
}: Pick<Found, "slug" | "name"> & {
  url: URL;
  play: PlayState;
  backHref: string;
}) {
  const [dialog, setDialog] = useState<VNode>();

  useEffect(() => {
    // getPuzzleState's "name", inline: importing it grows every puzzle page.
    // Saved or closed, the solve has had its form
    const { searchParams } = url;
    if (name || !play.solved || play.error) return;
    if (searchParams.has("saved") || searchParams.has("closed")) return;
    const { moves, flash, level } = play;
    const solve = { slug, moves, flash, level };
    const id = crypto.randomUUID();

    const ask = async (hasFailed = false) => {
      const { NameDialog } = await import("@/components/name-dialog.tsx");
      const onSubmit = async (event: NameSubmitEvent) => {
        event.preventDefault();
        try {
          const saved = await saveNamed(event.currentTarget, solve);
          if (saved) setDialog(saved);
        } catch {
          ask(true);
        }
      };
      setDialog(
        <NameDialog {...{ id, ...solve, backHref, onSubmit, hasFailed }} />,
      );
    };
    ask();
  }, []);

  return dialog ?? null;
}

/** The puzzle page as the browser makes it: the board the address describes. */
function Play({
  slug,
  puzzle,
  name,
  progress,
  tutorialDone,
  hasHintLimit,
  backHref,
}: Omit<OfflinePuzzleProps, "name"> & Found & { backHref: string }) {
  const url = getBoardUrl(new URL(location.href), puzzle);
  const play = derivePlayState(url, puzzle);
  const lead =
    !puzzle.number && puzzle.onboardingLevel
      ? getOnboardingLabel(puzzle.onboardingLevel)
      : undefined;

  return (
    <>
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

      <NameForm {...{ url, slug, name, play, backHref }} />
    </>
  );
}

/**
 * The offline puzzle page: one document for any puzzle URL, so the puzzle
 * comes from the address and everything about it is made in the browser.
 */
export function OfflinePuzzle(props: OfflinePuzzleProps) {
  const found = usePuzzleFile(props.name);
  const isToday = found?.puzzle.number === props.today;
  const back = getBackLink(
    isToday ? null : (found?.puzzle.archiveHref ?? null),
  );

  return (
    <>
      <Header back={back} />

      {found && <Play {...props} {...found} backHref={back.href} />}
    </>
  );
}
