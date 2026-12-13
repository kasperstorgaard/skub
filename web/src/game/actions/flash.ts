import { flashQuery } from "@/game/url.ts";

/** A switch as the request carries it: which way, on which puzzle. */
export type FlashAction = {
  slug: string;
  on: boolean;
};

/** The switch a form post carries: a `flash` field of `on` or `off`. */
export function parseFlash(slug: string, form: FormData): FlashAction {
  return { slug, on: form.get("flash") === "on" };
}

/** Where a switch lands: the bare puzzle, with the variant when turned on. */
export function getFlashLandingHref({ slug, on }: FlashAction): string {
  return `/puzzles/${slug}${flashQuery(on)}`;
}
