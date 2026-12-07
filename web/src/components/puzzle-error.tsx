type Props = {
  /** Where "Start over" goes: the puzzle without moves. */
  href: string;
};

export function PuzzleError({ href }: Props) {
  return (
    <p role="alert" className="text-text-2">
      That move didn't work. <a href={href}>Start over</a>
    </p>
  );
}
