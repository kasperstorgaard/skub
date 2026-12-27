import type { Signal } from "@preact/signals";
import { useState } from "preact/hooks";

import { replaceLocation } from "@/client/location.ts";
import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { Icon } from "@/components/icon.tsx";
import { PaperPlaneTilt } from "@/components/icons/paper-plane-tilt.ts";
import {
  canSubmit,
  getSubmitCloseHref,
  getSubmitStep,
} from "@/game/actions/submit.ts";
import { formatPuzzle } from "@/game/formatter.ts";
import type { SolveState } from "@/game/solver.ts";
import type { Puzzle } from "@/game/types.ts";

type Props = {
  puzzle: Signal<Puzzle>;
  href: Signal<string>;
  solveState: Signal<SolveState | undefined>;
  /** The logged-in player's address, used as Reply-To on submissions. */
  email?: string;
};

const FIELD = "border border-surface-4 p-2 bg-surface-2 text-2 rounded-1";

/**
 * The editor's submit sub-state, driven by `?submit=`: `compose` asks for an
 * optional message before sending, `sent` and `failed` are the answer.
 */
export function SubmitDialog({ puzzle, href, solveState, email }: Props) {
  const step = getSubmitStep(new URL(href.value));
  const closeHref = getSubmitCloseHref(href.value);
  const close = (event: Event) => {
    event.preventDefault();
    replaceLocation(href, closeHref);
  };

  if (step === "sent" || step === "failed") {
    const isSent = step === "sent";
    return (
      <Dialog data-offline-ok>
        <div className="flex flex-col gap-fl-2 text-text-2">
          <h2 className="text-fl-2 font-semibold text-text-1">
            {isSent ? "Puzzle sent" : "Puzzle not sent"}
          </h2>

          <p>
            {isSent
              ? "Nice! It's in my inbox. I'll take a look soon, and hopefully you'll see it in the game."
              : "The email didn't go through. Try again."}
          </p>
        </div>

        <DialogActions>
          <a href={closeHref} onClick={close} className="btn">
            Back to editor
          </a>
        </DialogActions>
      </Dialog>
    );
  }

  if (step !== "compose" || !canSubmit(puzzle.value, solveState.value)) {
    return null;
  }

  return <Compose {...{ puzzle, email, closeHref, close }} />;
}

function Compose({
  puzzle,
  email,
  closeHref,
  close,
}: Pick<Props, "puzzle" | "email"> & {
  closeHref: string;
  close: (event: Event) => void;
}) {
  // One id per dialog, so a redelivered post is the same submission
  const [id] = useState(() => crypto.randomUUID());

  return (
    <Dialog data-offline-ok>
      <Intro />

      <form
        id="submit"
        action="/puzzles/build/submit"
        method="post"
        className="flex flex-col gap-fl-2"
      >
        <input type="hidden" name="id" value={id} />
        <input
          type="hidden"
          name="markdown"
          value={formatPuzzle(puzzle.value)}
        />

        <ReplyField email={email} />

        <MessageField />
      </form>

      <DialogActions
        dismiss={
          <a href={closeHref} onClick={close} className={DISMISS}>
            Cancel
          </a>
        }
      >
        <button form="submit" type="submit" className="btn">
          <Icon icon={PaperPlaneTilt} /> Send
        </button>
      </DialogActions>
    </Dialog>
  );
}

function Intro() {
  return (
    <div className="flex flex-col gap-fl-2 text-text-2">
      <h2 className="text-fl-2 font-semibold text-text-1">Send in a puzzle</h2>

      <p>I play every one I get, the good ones make it into the game.</p>
    </div>
  );
}

function MessageField() {
  return (
    <label className="flex flex-col">
      <span className="sr-only">Message (optional)</span>
      <textarea
        name="message"
        placeholder="Message (optional)"
        rows={3}
        maxLength={2000}
        className={FIELD}
      />
    </label>
  );
}

/** A player with an address chooses whether to be named; a guest types one. */
function ReplyField({ email }: Pick<Props, "email">) {
  if (email) {
    return (
      <label className="flex items-baseline gap-2 text-text-2 text-1">
        <input
          type="checkbox"
          name="include_email"
          defaultChecked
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
        autoComplete="email"
        placeholder="Email (optional, so I can reply)"
        className={FIELD}
      />
    </label>
  );
}
