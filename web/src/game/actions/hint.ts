import type { Level } from "@/game/levels.ts";
import {
  flashQuery,
  getLevelParam,
  isFlashVariant,
  levelQuery,
  setFlashVariant,
} from "@/game/url.ts";

/** A hint spend as the request carries it: the board to come back to. */
export type HintAction = {
  slug: string;
  /** The URL's encoded moves, passed through untouched. */
  moves: string | null;
  cursor: string | null;
  flash: boolean;
  /** A lower level's board; always null with Flash on. */
  level: Level | null;
  /** The hinted move and moves left, when the browser's Worker found one: it posts the spend. */
  hint: { move: string; left: string } | null;
};

/** The spend a form post carries: `moves`, `cursor`, `hint_move` and `hint_left` fields, and `?variant=flash` or `?level=`. */
export function parseHint(slug: string, form: FormData, url: URL): HintAction {
  const flash = isFlashVariant(url.searchParams);
  const move = form.get("hint_move")?.toString();
  const left = form.get("hint_left")?.toString();

  return {
    slug,
    moves: form.get("moves")?.toString() || null,
    cursor: form.get("cursor")?.toString() || null,
    flash,
    level: flash ? null : getLevelParam(url.searchParams),
    hint: move && left ? { move, left } : null,
  };
}

/** The form a spend posts: the fields `parseHint` reads. */
export function getHintForm({
  moves,
  cursor,
  hint,
}: Pick<HintAction, "moves" | "cursor" | "hint">): FormData {
  const form = new FormData();
  if (moves) form.set("moves", moves);
  if (cursor) form.set("cursor", cursor);
  if (hint) {
    form.set("hint_move", hint.move);
    form.set("hint_left", hint.left);
  }
  return form;
}

/** Where a spend posts: the puzzle's hint, with the variant. */
export function getHintPostHref({
  slug,
  flash,
  level,
}: Pick<HintAction, "slug" | "flash" | "level">): string {
  return `/puzzles/${slug}/hint${flash ? flashQuery(flash) : levelQuery(level)}`;
}

/** Where a spend lands: the same board, same variant, with the hint open and its move if posted. */
export function getHintHref({
  slug,
  moves,
  cursor,
  flash,
  level,
  hint,
}: HintAction): string {
  const params = new URLSearchParams();
  if (moves) params.set("moves", moves);
  if (cursor) params.set("cursor", cursor);
  if (flash) setFlashVariant(params);
  else if (level) params.set("level", level);
  params.set("hint", "1");
  if (hint) {
    params.set("hint_move", hint.move);
    params.set("hint_left", hint.left);
  }
  return `/puzzles/${slug}?${params}`;
}
