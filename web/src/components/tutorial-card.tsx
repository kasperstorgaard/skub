import { Icon } from "@/components/icon.tsx";
import { ChalkboardTeacher } from "@/components/icons/chalkboard-teacher.ts";
import { TUTORIAL_PATH } from "@/game/tutorial.ts";

/** Home's card for a new player: it leads to the tutorial, not a puzzle's board. */
export function TutorialCard() {
  return (
    <a
      href={TUTORIAL_PATH}
      className="puzzle-card group flex flex-col gap-2 text-text-1 no-underline"
    >
      <div className="puzzle-card-thumb flex gap-fl-1 p-fl-3 place-content-center place-items-center text-3 text-text-2 border-2 border-link rounded-1 aspect-square lg:flex-col lg:gap-fl-1 lg:w-full group-hover:filter-[lighten(1.3)] transition-colors">
        <span className="flex gap-2 text-6">
          <Icon icon={ChalkboardTeacher} />
        </span>
      </div>

      <div className="flex flex-col">
        <span className="type-meta [font-weight:300] leading-tight text-text-2 group-hover:text-current">
          New here?
        </span>
        <span className="type-title">Learn the basics</span>
      </div>
    </a>
  );
}
