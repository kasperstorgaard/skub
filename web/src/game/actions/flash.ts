import type { Level } from "@/game/levels.ts";
import { levelQuery } from "@/game/url.ts";

/** A switch or dialog answer as the request carries it. */
export type FlashAction = {
  slug: string;
  on: boolean;
  /** "Not now": answered, nothing switched. */
  notNow: boolean;
  /** The query of the board the dialog was on. */
  search: string;
};

/**
 * The form a post carries: a `flash` field of `on` or `off`, or `answer=not-now`
 * with the `search` of the board it came from.
 */
export function parseFlash(slug: string, form: FormData): FlashAction {
  // The dialog's form carries `flash=on` for "Try it"; "Not now" overrides it.
  const notNow = form.get("answer") === "not-now";
  return {
    slug,
    on: form.get("flash") === "on" && !notNow,
    notNow,
    search: form.get("search")?.toString() ?? "",
  };
}

/**
 * Where an answer lands: the bare puzzle, on Flash's level when turned on, or
 * back on the board it came from for "Not now".
 */
export function getFlashLandingHref({
  slug,
  on,
  level,
  notNow = false,
  search = "",
}: Pick<FlashAction, "slug" | "on"> &
  Partial<Pick<FlashAction, "notNow" | "search">> & {
    /** Flash's level for the puzzle, when it has one. */
    level?: Level;
  }): string {
  if (!notNow) return `/puzzles/${slug}${on ? levelQuery(level) : ""}`;

  const params = new URLSearchParams(search);
  params.delete("flash");
  const query = params.toString();
  return `/puzzles/${slug}${query ? `?${query}` : ""}`;
}
