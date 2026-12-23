import { Cta } from "@/components/cta.tsx";
import { PieceIcon } from "@/components/piece-icon.tsx";
import { TUTORIAL_PATH } from "@/game/tutorial.ts";

/** Points a new player at the tutorial, beside the board. */
export function TutorialNudge() {
  return (
    <Cta kind="secondary" className="animate-fade-in">
      <p className="min-w-[16ch] text-center leading-snug">
        Tip: click and move blockers <PieceIcon piece="blocker" /> to stop the
        puck <PieceIcon piece="puck" /> mid-slide
      </p>

      <a href={TUTORIAL_PATH} className="btn" data-variant="quiet">
        Learn the basics
      </a>
    </Cta>
  );
}
