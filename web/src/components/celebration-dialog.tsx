import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { Icon } from "@/components/icon.tsx";
import { ArrowRight } from "@/components/icons/arrow-right.ts";
import { ChatCircleDots } from "@/components/icons/chat-circle-dots.ts";
import { Ranking } from "@/components/icons/ranking.ts";
import { SolveMarks } from "@/components/solve-marks.tsx";
import { SolvedDismiss } from "@/components/solved-dismiss.tsx";
import type { CelebrationAction } from "@/game/celebration.ts";
import type { Level } from "@/game/levels.ts";
import type { Move, Puzzle } from "@/game/types.ts";
import { getCelebrationCloseHref, levelQuery } from "@/game/url.ts";

// Where a star starts its fly-in, in em from where it lands: five spots evenly
// on a circle up and to the left.
const FLY_BASE = [-4, -2];
const FLY_RADIUS = 1;
const FLY_STARTS = [0, 1, 2, 3, 4].map((i) => {
  const radians = (i * 72 * Math.PI) / 180;
  return [
    FLY_BASE[0] + FLY_RADIUS * Math.cos(radians),
    FLY_BASE[1] + FLY_RADIUS * Math.sin(radians),
  ] as const;
});

type Props = {
  slug: string;
  href: string;
  puzzle: Pick<Puzzle, "minMoves">;
  /** This solve's moves, after the start: its stars and what a save posts. */
  moves: Move[];
  /** The server said this solve took a new path. */
  isPioneer: boolean;
  isPerfect: boolean;
  /** The level played: saved with `?level=`, and its solutions tab. */
  level?: Level | null;
  /** The second call to action: picked by the server per player and puzzle. */
  action: CelebrationAction;
  /** Where Play one more goes: the server's recommended puzzle. */
  nextHref: string;
  /** The player has rated this puzzle. */
  isRated: boolean;
  /** Set when the solve isn't recorded yet: a form posts it. */
  save?: { id: string; name: string };
};

function getRateHref(href: string) {
  const url = new URL(href);
  url.searchParams.set("dialog", "feedback");
  url.searchParams.set("from", "prompted");
  return url.href;
}

function getHeadline(isPerfect: boolean, isPioneer: boolean) {
  if (!isPerfect) return "Solved!";
  return isPioneer ? "Amazing!" : "Perfect!";
}

export function CelebrationDialog(props: Props) {
  const { slug, href, puzzle, moves, isPioneer, level, save } = props;
  const { isPerfect, action, isRated } = props;
  // Rate holds the main slot until it's rated; then the link is enough
  const isRatePrimary = action === "rate" && !isRated;
  const headline = getHeadline(isPerfect, isPioneer);

  return (
    // Overflow visible: the stars fly in from outside the dialog
    <Dialog
      closeHref={save ? undefined : getCelebrationCloseHref(href)}
      className="overflow-visible"
    >
      <div className="flex flex-col gap-fl-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-fl-2 font-semibold text-text-1">{headline}</h2>

          <SolveMarks
            puzzle={puzzle}
            solve={{ moves, level: level ?? null }}
            isPioneer={isPioneer}
            flyStarts={pickFlyStarts()}
          />
        </div>

        <p className="text-3 text-text-2">Thanks for playing. What's next?</p>

        {save && <SaveForm {...{ slug, level, moves, save }} />}
      </div>

      {/* No way out while the solve is unrecorded */}
      <DialogActions dismiss={!save && <SolvedDismiss href={href} />}>
        <a
          href={`/puzzles/${slug}/solutions${levelQuery(level)}`}
          className="btn"
        >
          <Icon icon={Ranking} /> See solutions
        </a>

        <SecondAction
          href={href}
          action={action}
          nextHref={props.nextHref}
          isRatePrimary={isRatePrimary}
        />
      </DialogActions>
    </Dialog>
  );
}

/** Three of the five starts, no two the same. Server-rendered only, so a random pick is safe. */
function pickFlyStarts() {
  return FLY_STARTS.toSorted(() => Math.random() - 0.5).slice(0, 3);
}

type SecondActionProps = {
  href: string;
  action: CelebrationAction;
  nextHref: string;
  isRatePrimary: boolean;
};

function SecondAction({
  href,
  action,
  nextHref,
  isRatePrimary,
}: SecondActionProps) {
  if (isRatePrimary) {
    return (
      <a href={getRateHref(href)} className="btn">
        <Icon icon={ChatCircleDots} /> Rate it
      </a>
    );
  }

  if (action === "build") {
    return (
      <a href="/puzzles/new" className="btn">
        Build your own <Icon icon={ArrowRight} />
      </a>
    );
  }

  return (
    <a href={nextHref} className="btn">
      Play one more <Icon icon={ArrowRight} />
    </a>
  );
}

type SaveFormProps = Pick<Props, "slug" | "level" | "moves"> & {
  save: NonNullable<Props["save"]>;
};

// Records a solve the server doesn't have yet.
function SaveForm({ slug, level, moves, save }: SaveFormProps) {
  return (
    <form action={`/puzzles/${slug}${levelQuery(level)}`} method="post">
      <input type="hidden" name="name" value={save.name} />
      <input type="hidden" name="id" value={save.id} />
      <input type="hidden" name="moves" value={JSON.stringify(moves)} />
      <button className="btn" type="submit">
        Save solve
      </button>
    </form>
  );
}
