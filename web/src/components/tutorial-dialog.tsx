import { DialogActions } from "@/components/dialog-actions.tsx";
import { Dialog } from "@/components/dialog.tsx";
import { DISMISS } from "@/components/dismiss.ts";
import { Icon } from "@/components/icon.tsx";
import { X } from "@/components/icons/x.ts";
import {
  getTutorialHref,
  TUTORIAL_PATH,
  type TutorialStep,
} from "@/game/tutorial.ts";

type Props = {
  step: TutorialStep;
};

export function TutorialDialog({ step }: Props) {
  return (
    <Dialog>
      {step === "welcome" && <Welcome />}
      {step === "pieces" && <Pieces />}
      {step === "solved" && <Solved />}
    </Dialog>
  );
}

function Welcome() {
  return (
    <>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <h1 className="text-fl-2 leading-flat text-text-1">
          Welcome to <strong className="text-ui-2">Skub!</strong>
        </h1>

        <p>A sliding puzzle game inspired by the boardgame Ricochet Robots.</p>

        <p className="text-text-3 text-fl-min">
          <em>Skub</em> [ˈsgɔb] means "push" in Danish.
        </p>
      </div>

      <DialogActions
        dismiss={
          <a href="/" className={DISMISS}>
            Home
          </a>
        }
      >
        <a href={getTutorialHref("pieces")} className="btn" autofocus>
          How it works
        </a>
      </DialogActions>
    </>
  );
}

function Pieces() {
  return (
    <>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <h1 className="text-fl-2 leading-tight text-text-1">How it works</h1>

        <p>
          Your goal is simple: get the puck <IconPuck /> to stop{" "}
          <strong>exactly</strong> on the target <IconDestination />, using the
          blockers <IconBlocker /> to help you.
        </p>

        <p className="text-pretty">
          Click a blocker <IconBlocker /> or the puck <IconPuck /> to select it,
          then decide which direction to move it. The catch: pieces{" "}
          <strong>keep sliding</strong> until they hit something.
        </p>

        <p className="pointer-fine:hidden">
          Tip: you can flick/swipe the pieces instead of clicking
        </p>
      </div>

      <DialogActions
        dismiss={
          <a href={getTutorialHref("welcome")} className={DISMISS}>
            Back
          </a>
        }
      >
        <a href={getTutorialHref("solve")} className="btn">
          Try it!
        </a>
      </DialogActions>
    </>
  );
}

function Solved() {
  return (
    <>
      <div className="flex flex-col gap-fl-2 text-text-2">
        <h1 className="text-fl-2 leading-tight text-text-1">
          You found a solution!
        </h1>

        <p>Every puzzle has many solutions, each ranked by number of moves.</p>

        <p>Next up: today's puzzle, or an easier starter.</p>
      </div>

      <form action={TUTORIAL_PATH} method="post" className="w-full">
        <DialogActions
          dismiss={
            <a href={getTutorialHref("pieces")} className={DISMISS}>
              Back
            </a>
          }
        >
          <button type="submit" className="btn">
            I'm ready!
          </button>
        </DialogActions>
      </form>
    </>
  );
}

function IconPuck() {
  return (
    <svg viewBox="0 0 50 50" className="inline size-[1em] align-[-0.125em]">
      <circle cx="25" cy="25" r="20" fill="var(--color-ui-2)" />
    </svg>
  );
}

function IconBlocker() {
  return (
    <svg viewBox="0 0 50 50" className="inline size-[1em] align-[-0.125em]">
      <rect
        x="5"
        y="5"
        width="40"
        height="40"
        rx="6"
        ry="6"
        fill="var(--color-ui-3)"
      />
    </svg>
  );
}

function IconDestination() {
  return (
    <span className="inline-flex items-center justify-center w-4 h-4 border border-ui-1 -mb-1">
      <Icon icon={X} className="text-ui-1 text-[1.3em]" />
    </span>
  );
}
