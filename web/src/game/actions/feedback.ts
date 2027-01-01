import {
  FEEDBACK_SOURCES,
  type FeedbackSource,
  parseRating,
  type Rating,
} from "@/game/feedback.ts";

/** The most of a message that is kept. */
export const MAX_MESSAGE = 2000;

/** The most of a client-made id that is kept; a real one is a 36-character UUID. */
export const MAX_ID = 64;

/** The longest page address that is kept; a longer one goes home. */
const MAX_RETURN_HREF = 4096;

/** A feedback submission as the request carries it. */
export type FeedbackAction = {
  /** The puzzle it is about. */
  slug?: string;
  /** Made when the form was rendered, so a redelivered post is the same one. */
  id: string;
  rating?: Rating;
  message: string;
  source: FeedbackSource;
  /** What a guest typed as a reply address. */
  email?: string;
  /** A named player left "include my email" checked. */
  includeEmail: boolean;
  /** The page it was sent from: where the answer lands. */
  returnHref: string;
};

/** An optional address typed into a form; anything unlike one is dropped. */
export function toEmail(value: FormDataEntryValue | null) {
  const email = value?.toString().trim() ?? "";
  return /^[^\s@]+@[^\s@]+$/.test(email) && email.length <= 254
    ? email
    : undefined;
}

/** Back to the page the feedback came from: same origin and not oversized, else home. */
export function toReturnHref(value: FormDataEntryValue | null, base: URL) {
  try {
    const url = new URL(value?.toString() ?? "/", base);
    const href = url.pathname + url.search;
    // `/.//evil.com` normalises to `//evil.com`, a link to another origin.
    const isOwnPage = url.origin === base.origin && !href.startsWith("//");
    if (isOwnPage && href.length <= MAX_RETURN_HREF) return href;
  } catch {
    // Falls through to home.
  }
  return "/";
}

/** The form a post carries, as the feedback dialog renders it. */
export function parseFeedback(form: FormData, base: URL): FeedbackAction {
  const source = form.get("source")?.toString() as FeedbackSource;
  return {
    slug: form.get("slug")?.toString() || undefined,
    id: form.get("id")!.toString().slice(0, MAX_ID),
    rating: parseRating(form),
    message: form.get("message")?.toString().trim().slice(0, MAX_MESSAGE) ?? "",
    source: FEEDBACK_SOURCES.includes(source) ? source : "panel",
    email: toEmail(form.get("email")),
    includeEmail: form.has("include_email"),
    returnHref: toReturnHref(form.get("return"), base),
  };
}

/**
 * Who a message is from and where a reply goes. A named player chooses by
 * leaving "include my email" checked, a guest by typing an address. A bare
 * rating has nothing to reply to.
 */
export function getSender(
  player: { name?: string; email?: string },
  action: Pick<FeedbackAction, "message" | "email" | "includeEmail">,
) {
  const { message, email, includeEmail } = action;
  const identified = !player.email || !message || includeEmail;
  const replyTo = !message
    ? undefined
    : player.email
      ? identified
        ? player.email
        : undefined
      : email;
  return { name: identified ? player.name : undefined, replyTo };
}

export type FeedbackStep = "ask" | "sent" | "failed";

/** The page with the feedback dialog at a step, over whatever it showed. */
export function getFeedbackHref(
  href: string,
  step: FeedbackStep,
  from?: FeedbackSource,
) {
  const url = new URL(href, "http://skub");
  url.searchParams.set(
    "dialog",
    step === "ask" ? "feedback" : `feedback-${step}`,
  );
  if (from) url.searchParams.set("from", from);
  else url.searchParams.delete("from");
  return url.pathname + url.search;
}

/** The page as it was before the dialog opened. */
export function getFeedbackCloseHref(href: string) {
  const url = new URL(href, "http://skub");
  url.searchParams.delete("dialog");
  url.searchParams.delete("from");
  return url.pathname + url.search;
}

/** The step the URL asks for, if it asks for one. */
export function getFeedbackStep(url: URL): FeedbackStep | undefined {
  const dialog = url.searchParams.get("dialog");
  if (dialog === "feedback") return "ask";
  if (dialog === "feedback-sent") return "sent";
  if (dialog === "feedback-failed") return "failed";
  return undefined;
}

/** Where the dialog was opened from; the sidebar's link is the default. */
export function getFeedbackSource(url: URL): FeedbackSource {
  const from = url.searchParams.get("from") as FeedbackSource;
  return FEEDBACK_SOURCES.includes(from) ? from : "panel";
}
