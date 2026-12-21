type Props = {
  piece: "puck" | "blocker";
};

/** A piece drawn inline in a line of text. */
export function PieceIcon({ piece }: Props) {
  return (
    <svg viewBox="0 0 50 50" className="inline size-[1em] align-[-0.125em]">
      {piece === "puck" ? (
        <circle cx="25" cy="25" r="20" fill="var(--color-ui-2)" />
      ) : (
        <rect
          x="5"
          y="5"
          width="40"
          height="40"
          rx="6"
          ry="6"
          fill="var(--color-ui-3)"
        />
      )}
    </svg>
  );
}
