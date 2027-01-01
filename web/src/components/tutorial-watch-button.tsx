import { clsx } from "clsx/lite";

import { Icon } from "@/components/icon.tsx";
import { Play } from "@/components/icons/play.ts";

type Props = {
  /** Where "Show me" goes: the tutorial replaying its solution. */
  href: string;
  /** Keeps its space without showing, so the board doesn't move when it goes. */
  isHidden?: boolean;
};

export function TutorialWatchButton({ href, isHidden }: Props) {
  return (
    <aside
      className={clsx(
        "flex flex-col items-center place-content-center gap-fl-1 mt-fl-4 text-center text-text-2 animate-fade-in",
        isHidden && "invisible",
      )}
    >
      <p className="leading-flat text-fl-min lg:hidden">Rather watch?</p>
      <p className="leading-flat text-fl-min max-lg:hidden">
        Rather watch a solve?
      </p>
      <a href={href} className="btn shadow-sm">
        <Icon icon={Play} /> Show me
      </a>
    </aside>
  );
}
