import { clsx } from "clsx/lite";

import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { Icon } from "@/components/icon.tsx";
import { ArrowRight } from "@/components/icons/arrow-right.ts";
import { HandsClapping } from "@/components/icons/hands-clapping.ts";
import { PaperPlaneTilt } from "@/components/icons/paper-plane-tilt.ts";
import { SmileyMeh } from "@/components/icons/smiley-meh.ts";
import type { FeedbackStep } from "@/game/actions/feedback.ts";
import type { FeedbackSource } from "@/game/feedback.ts";

type Props = {
  step: FeedbackStep;
  /** The puzzle it rates; unset, the dialog is feedback about the game. */
  puzzle?: { slug: string; name: string };
  /** The page the dialog answers back to: the board, as it was before. */
  closeHref: string;
  source: FeedbackSource;
  /** Made when the form is rendered, so a redelivered post is the same one. */
  id: string;
  /** The logged-in player's address, used as Reply-To. */
  email?: string;
  /** Where Play one more goes. */
  nextHref: string;
};

// Full width, equal segments, so the two rating rows line up as one block
const SEGMENTS = clsx(
  "grid grid-flow-col auto-cols-fr gap-1 p-1 m-0 min-w-0",
  "rounded-round bg-surface-2 border-0",
);
// Overlays, not sr-only: Playwright can't click a clipped 1px radio.
// Invisible but full size over its segment, so a click lands on it
const RADIO = "absolute inset-0 m-0 opacity-0 cursor-pointer";
// A segment lights up in its own colour once picked
const SEGMENT = clsx(
  "relative flex items-center justify-center gap-2 py-2 px-2 rounded-round",
  "text-2 whitespace-nowrap cursor-pointer",
  "text-text-2 hover:text-text-1 has-checked:text-text-1",
  "has-focus-visible:outline-2 has-focus-visible:outline-brand",
);

// Liked reads teal, not for me a shrugging amber rather than a red "bad";
// difficulty runs teal, violet, orange. Full class names, so Tailwind finds them.
const TONES = {
  good: "has-checked:bg-teal-4/30 [&_svg]:text-teal-4",
  bad: "has-checked:bg-yellow-7/30 [&_svg]:text-yellow-7",
  easy: "has-checked:bg-teal-4/30",
  right: "has-checked:bg-violet-5/35",
  hard: "has-checked:bg-orange-6/30",
};

const DIFFICULTY = [
  ["easy", "Easy"],
  ["right", "Just right"],
  ["hard", "Hard"],
] as const;

/** The thanks, or the apology. */
function Answer({
  step,
  closeHref,
  nextHref,
}: Pick<Props, "step" | "closeHref" | "nextHref">) {
  const isSent = step === "sent";

  return (
    <Dialog>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <h2 className="text-fl-2 font-semibold text-text-1">
          {isSent ? "Thanks!" : "Not sent"}
        </h2>

        <p>
          {isSent
            ? "It helps more than you think."
            : "That didn't go through. Try again."}
        </p>
      </div>

      <DialogActions
        dismiss={
          <a href={closeHref} className={DISMISS}>
            Close
          </a>
        }
      >
        {isSent && (
          <a href={nextHref} className="btn">
            Play one more <Icon icon={ArrowRight} />
          </a>
        )}
      </DialogActions>
    </Dialog>
  );
}

/** Two rows of segments: how hard, and whether it was liked. */
function RatingFields() {
  return (
    <div className="grid gap-2">
      <fieldset className={SEGMENTS}>
        <legend className="sr-only">Difficulty</legend>
        {DIFFICULTY.map(([value, label]) => (
          <label key={value} className={clsx(SEGMENT, TONES[value])}>
            <input
              type="radio"
              name="difficulty"
              value={value}
              className={RADIO}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <fieldset className={SEGMENTS}>
        <legend className="sr-only">Did you like it?</legend>
        <label className={clsx(SEGMENT, TONES.good)}>
          <input type="radio" name="liked" value="yes" className={RADIO} />
          <Icon icon={HandsClapping} /> Liked it
        </label>
        <label className={clsx(SEGMENT, TONES.bad)}>
          <input type="radio" name="liked" value="no" className={RADIO} />
          <Icon icon={SmileyMeh} /> Not for me
        </label>
      </fieldset>
    </div>
  );
}

function MessageField({ isGame }: { isGame: boolean }) {
  return (
    <label className="flex flex-col">
      <span className="sr-only">
        {isGame ? "Message" : "Anything else (optional)"}
      </span>
      <textarea
        name="message"
        placeholder={isGame ? "Message" : "Anything else? (optional)"}
        rows={2}
        maxLength={2000}
        required={isGame}
        className={FIELD}
      />
    </label>
  );
}

const FIELD = "border border-surface-4 p-2 bg-surface-2 text-2 rounded-1";

/** A named player chooses whether to be named; a guest types an address. */
function ReplyField({ email }: Pick<Props, "email">) {
  if (email) {
    return (
      <label className="flex items-baseline gap-2 text-text-2 text-1">
        <input
          type="checkbox"
          name="include_email"
          checked
          className="shrink-0"
        />
        <span className="min-w-0 wrap-anywhere">
          Include my email (<span className="ph-no-capture">{email}</span>)
        </span>
      </label>
    );
  }

  return (
    <label className="flex flex-col">
      <span className="sr-only">Email (optional, so I can reply)</span>
      <input
        type="email"
        name="email"
        autocomplete="email"
        placeholder="Email (optional, so I can reply)"
        className={FIELD}
      />
    </label>
  );
}

/** Rates a puzzle and/or sends a line of feedback; the answer is a step of its own. */
export function FeedbackDialog(props: Props) {
  const { step, puzzle, closeHref, source, id, email } = props;
  if (step !== "ask") return <Answer {...props} />;

  return (
    <Dialog>
      {puzzle ? (
        <h2 className="text-fl-2 font-semibold text-text-1">
          How was {puzzle.name}?
        </h2>
      ) : (
        <div className="flex flex-col gap-fl-2 text-text-2">
          <h2 className="text-fl-2 font-semibold text-text-1">Send feedback</h2>
          <p>Ideas, wishes, bugs: it all helps.</p>
        </div>
      )}

      <form
        id="feedback"
        action="/feedback"
        method="post"
        className="flex flex-col gap-fl-2"
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="return" value={closeHref} />
        <input type="hidden" name="source" value={source} />
        {puzzle && <input type="hidden" name="slug" value={puzzle.slug} />}

        {puzzle && <RatingFields />}

        <MessageField isGame={!puzzle} />

        {/* Always shown: the server drops it when there is no message */}
        <ReplyField email={email} />
      </form>

      <DialogActions
        dismiss={
          <a href={closeHref} className={DISMISS}>
            Not now
          </a>
        }
      >
        <button form="feedback" type="submit" className="btn">
          <Icon icon={PaperPlaneTilt} /> Send
        </button>
      </DialogActions>
    </Dialog>
  );
}
