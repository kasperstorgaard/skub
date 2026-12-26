import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { Icon } from "@/components/icon.tsx";
import { ArrowRight } from "@/components/icons/arrow-right.ts";
import { ChatCircleDots } from "@/components/icons/chat-circle-dots.ts";
import { Ranking } from "@/components/icons/ranking.ts";
import { Stars } from "@/components/stars.tsx";
import type { CelebrationAction } from "@/game/celebration.ts";
import type { Level } from "@/game/levels.ts";
import type { ScoreKind } from "@/game/score.ts";
import type { Move } from "@/game/types.ts";
import {
  getCelebrationCloseHref,
  getResetHref,
  levelQuery,
  variantQuery,
} from "@/game/url.ts";

type Props = {
  slug: string;
  href: string;
  stars: ScoreKind[];
  isPerfect: boolean;
  /** A Flash solve: saved with `?variant=flash`. */
  flash?: boolean;
  /** The level played: saved with `?level=`, and its solutions tab. */
  level?: Level | null;
  /** The second call to action: picked by the server per player and puzzle. */
  action: CelebrationAction;
  /** Where Play one more goes: the server's recommended puzzle. */
  nextHref: string;
  /** The player has rated this puzzle. */
  isRated: boolean;
  /** Set when the solve isn't recorded yet: a form that posts it, in place of the stars. */
  save?: { id: string; name: string; moves: Move[] };
};

function getRateHref(href: string) {
  const url = new URL(href);
  url.searchParams.set("dialog", "feedback");
  url.searchParams.set("from", "prompted");
  return url.href;
}

function getHeadline(isPerfect: boolean, stars: ScoreKind[]) {
  if (!isPerfect) return "Solved!";
  return stars.includes("first") ? "Amazing!" : "Perfect!";
}

export function CelebrationDialog(props: Props) {
  const { slug, href, stars, isPerfect, flash, level, action, isRated, save } =
    props;
  // Rate holds the main slot until it's rated; then the link is enough
  const isRatePrimary = action === "rate" && !isRated;
  const headline = getHeadline(isPerfect, stars);

  return (
    <Dialog closeHref={save ? undefined : getCelebrationCloseHref(href)}>
      <div className="flex flex-col gap-fl-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-fl-2 font-semibold text-text-1">{headline}</h2>

          <Outcome
            slug={slug}
            flash={flash}
            level={level}
            stars={stars}
            save={save}
          />
        </div>

        <p className="text-3 text-text-2">Thanks for playing. What's next?</p>
      </div>

      <DialogActions dismiss={<Dismiss href={href} canSave={!!save} />}>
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

type DismissProps = {
  href: string;
  canSave: boolean;
};

// Two ways out: close, or the board again. Not while the solve is unrecorded.
function Dismiss({ href, canSave }: DismissProps) {
  if (canSave) return null;

  return (
    <div className="flex flex-wrap justify-center gap-x-fl-2 gap-y-1">
      <a href={getCelebrationCloseHref(href)} className={DISMISS}>
        Close
      </a>

      <a href={getResetHref(href)} className={DISMISS}>
        Play again
      </a>
    </div>
  );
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

type OutcomeProps = Pick<Props, "slug" | "flash" | "level" | "stars" | "save">;

// The stars once the solve is recorded; until then the form that records it.
function Outcome({ slug, flash, level, stars, save }: OutcomeProps) {
  if (!save) {
    return (
      <Stars
        kinds={stars}
        className="shrink-0 text-[calc(var(--text-fl-2)*1.25)]"
      />
    );
  }

  return (
    <form
      action={`/puzzles/${slug}${variantQuery({ flash, level })}`}
      method="post"
    >
      <input type="hidden" name="name" value={save.name} />
      <input type="hidden" name="id" value={save.id} />
      <input type="hidden" name="moves" value={JSON.stringify(save.moves)} />
      <button className="btn" type="submit">
        Save solve
      </button>
    </form>
  );
}
