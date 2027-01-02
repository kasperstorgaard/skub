/** Shared by a puzzle's card and its page, so one board grows into the other. */
export function getBoardTransitionName(slug: string): string {
  return `puzzle-${slug}`;
}
