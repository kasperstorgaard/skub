import {
  type Feedback,
  REASON_TAG_VALUES,
  type ReasonTag,
  SOLUTION_TAG_VALUES,
  type SolutionTag,
  stripVariant,
} from "@/game/candidates.ts";

/** A rating from a form: half steps, 0.5–5. Throws on anything else. */
export function parseRating(raw: string): number {
  const rating = Number(raw);
  if (raw === "" || !(rating >= 0.5 && rating <= 5) || (rating * 2) % 1 !== 0) {
    throw new Error(`Invalid rating: ${raw}`);
  }
  return rating;
}

/** What one click or save on the feedback form sends. */
export type FeedbackInput = {
  /** A rating button's value; empty clears the rating. */
  rating: string | null;
  /** A reason button's value. */
  toggle: string | null;
  /** The note textarea; absent from a form without one, which keeps the stored note. */
  note: string | null;
};

/** A textarea's CRLF line breaks as plain newlines. */
const normalizeNote = (note: string) => note.replaceAll("\r\n", "\n");

/** Applies the input to the stored feedback, a full overwrite of rating, reasons and note. */
export function applyFeedback(
  stored: Feedback,
  { rating, toggle, note }: FeedbackInput,
): Feedback {
  // Clearing the rating drops the qualitative detail too.
  if (rating === "") return { rating: undefined, reasons: [], note: undefined };

  const reasons = stored.reasons ?? [];
  if (toggle !== null && !REASON_TAG_VALUES.includes(toggle)) {
    throw new Error(`Invalid reason: ${toggle}`);
  }
  const tag = toggle as ReasonTag | null;
  const next =
    tag === null
      ? reasons
      : reasons.includes(tag)
        ? reasons.filter((reason) => reason !== tag)
        : [...reasons, tag];

  return {
    rating: rating === null ? stored.rating : parseRating(rating),
    reasons: next,
    note: note === null ? stored.note : normalizeNote(note) || undefined,
  };
}

/** Toggles one tag on one route, merging into the stored map; an empty route or map is dropped. */
export function toggleRouteTag(
  stored: Feedback,
  moves: string,
  toggle: string,
): Feedback["solutionTags"] {
  if (!SOLUTION_TAG_VALUES.includes(toggle as SolutionTag)) {
    throw new Error(`Invalid tag: ${toggle}`);
  }
  const tag = toggle as SolutionTag;
  const current = stored.solutionTags?.[moves] ?? [];
  const tags = current.includes(tag)
    ? current.filter((value) => value !== tag)
    : [...current, tag];

  const { [moves]: _, ...rest } = stored.solutionTags ?? {};
  const merged = tags.length ? { ...rest, [moves]: tags } : rest;
  return Object.keys(merged).length ? merged : undefined;
}

/** The solution a `?solution=` names, or null when absent or not one of the routes. */
export function parseSolutionIndex(
  raw: string | null,
  count: number,
): number | null {
  if (raw === null) return null;
  const index = Number(raw);
  return Number.isInteger(index) && index >= 0 && index < count ? index : null;
}

/** The versions either side of a slug in its family, base first. */
export function versionNeighbours(
  slugs: string[],
  slug: string,
): { previous: string | null; next: string | null } {
  const family = slugs
    .filter((value) => stripVariant(value) === stripVariant(slug))
    .toSorted();
  const position = family.indexOf(slug);
  return {
    previous: family[position - 1] ?? null,
    next: family[position + 1] ?? null,
  };
}
