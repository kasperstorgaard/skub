import { PieceIcon } from "@/components/piece-icon.tsx";
import { TUTORIAL_PATH } from "@/game/tutorial.ts";

/** Points a new player at the tutorial, beside the board. */
export function TutorialNudge() {
  return (
    <aside className="flex flex-col place-content-center gap-2 p-2 px-3 max-w-2xs mx-auto mt-fl-2 text-text-2 text-pretty animate-fade-in print:hidden">
      <p className="min-w-[16ch] text-center leading-snug">
        Tip: click and move blockers <PieceIcon piece="blocker" /> to stop the
        puck <PieceIcon piece="puck" /> mid-slide
      </p>

      <a href={TUTORIAL_PATH} className="btn">
        Learn the basics
      </a>
    </aside>
  );
}
