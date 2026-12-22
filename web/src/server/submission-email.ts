import type { OutgoingEmail } from "@/server/resend.ts";

export const SUBMISSIONS_FROM = "Skub <submissions@skub.app>";

type SubmissionRow = {
  name: string | null;
  reply_to: string | null;
  message: string;
  puzzle_name: string;
  puzzle_slug: string;
  min_moves: number;
  markdown: string;
};

/** A board sent in, in Deno's format: the board in the body and attached. */
export function submissionEmail(
  row: SubmissionRow,
): Pick<
  OutgoingEmail,
  "from" | "subject" | "text" | "replyTo" | "attachments"
> {
  const name = row.puzzle_name || "Untitled";
  const replyTo = row.reply_to ?? undefined;

  return {
    from: SUBMISSIONS_FROM,
    subject: `Puzzle submission: ${name}`,
    replyTo,
    text: [
      `Name: ${name}`,
      `Moves: ${row.min_moves || "unknown"}`,
      `From: ${row.name || "anonymous"}${replyTo ? ` <${replyTo}>` : ""}`,
      "",
      ...(row.message ? ["Message:", row.message, ""] : []),
      row.markdown,
    ].join("\n"),
    attachments: [
      {
        filename: `${row.puzzle_slug || "submission"}.md`,
        content: row.markdown,
      },
    ],
  };
}
