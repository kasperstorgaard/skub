import { MAX_ID, MAX_MESSAGE, toEmail } from "@/game/actions/feedback.ts";
import type { SolveState } from "@/game/solver.ts";
import type { Puzzle } from "@/game/types.ts";

/** The longest board file that is taken in; real ones are under 1 KB. */
const MAX_MARKDOWN = 16_384;

/** A board submission as the request carries it. */
export type SubmitAction = {
  /** Made when the form was rendered, so a redelivered post is the same one. */
  id: string;
  markdown: string;
  message: string;
  /** What a guest typed as a reply address. */
  email?: string;
  /** A player with an address left "include my email" checked. */
  includeEmail: boolean;
};

export type SubmitStep = "compose" | "sent" | "failed";

/** The form a post carries, as the submit dialog renders it; `null` when the board is oversized. */
export function parseSubmission(form: FormData): SubmitAction | null {
  const markdown = form.get("markdown")!.toString();
  if (markdown.length > MAX_MARKDOWN) return null;

  return {
    id: form.get("id")!.toString().slice(0, MAX_ID),
    markdown,
    message: form.get("message")?.toString().trim().slice(0, MAX_MESSAGE) ?? "",
    email: toEmail(form.get("email")),
    includeEmail: form.has("include_email"),
  };
}

/**
 * Who a submission is from and where a reply goes. A player with an address
 * chooses by leaving "include my email" checked, a guest by typing one.
 */
export function getSubmitSender(
  player: { name?: string; email?: string },
  action: Pick<SubmitAction, "email" | "includeEmail">,
) {
  const identified = !player.email || action.includeEmail;
  const replyTo = player.email
    ? identified
      ? player.email
      : undefined
    : action.email;
  return { name: identified ? player.name : undefined, replyTo };
}

/** The editor at a step of sending a board in. */
export function getSubmitHref(href: string, step: SubmitStep) {
  const url = new URL(href, "http://skub");
  url.searchParams.set("submit", step);
  return url.pathname + url.search;
}

/** The editor as it was before the dialog opened. */
export function getSubmitCloseHref(href: string) {
  const url = new URL(href, "http://skub");
  url.searchParams.delete("submit");
  return url.pathname + url.search;
}

/** The step the URL asks for, if it asks for one. */
export function getSubmitStep(url: URL): SubmitStep | undefined {
  const step = url.searchParams.get("submit");
  if (step === "compose" || step === "sent" || step === "failed") return step;
  return undefined;
}

/**
 * Whether the board can be sent in: once the solve has found a solution, or
 * has given up on its budget (a busy board goes through unconfirmed).
 */
export function canSubmit(
  puzzle: Pick<Puzzle, "minMoves">,
  solveState?: SolveState,
) {
  if (puzzle.minMoves) return true;
  return solveState?.type === "error" && solveState.reason === "budget";
}
