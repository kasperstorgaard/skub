/** A hint spend as the request carries it: the board to come back to. */
export type HintAction = {
  slug: string;
  /** The URL's encoded moves, passed through untouched. */
  moves: string | null;
  cursor: string | null;
  flash: boolean;
};

/** The spend a form post carries: `moves` and `cursor` fields, and `?flash=1`. */
export function parseHint(slug: string, form: FormData, url: URL): HintAction {
  return {
    slug,
    moves: form.get("moves")?.toString() || null,
    cursor: form.get("cursor")?.toString() || null,
    flash: url.searchParams.get("flash") === "1",
  };
}

/** The form a spend posts: the fields `parseHint` reads. */
export function getHintForm({
  moves,
  cursor,
}: Pick<HintAction, "moves" | "cursor">): FormData {
  const form = new FormData();
  if (moves) form.set("moves", moves);
  if (cursor) form.set("cursor", cursor);
  return form;
}

/** Where a spend posts: the puzzle's hint, with the variant. */
export function getHintPostHref({
  slug,
  flash,
}: Pick<HintAction, "slug" | "flash">): string {
  return `/puzzles/${slug}/hint${flash ? "?flash=1" : ""}`;
}

/** Where a spend lands: the same board, same variant, with the hint open. */
export function getHintHref({
  slug,
  moves,
  cursor,
  flash,
}: HintAction): string {
  const params = new URLSearchParams();
  if (moves) params.set("moves", moves);
  if (cursor) params.set("cursor", cursor);
  if (flash) params.set("flash", "1");
  params.set("hint", "1");
  return `/puzzles/${slug}?${params}`;
}
