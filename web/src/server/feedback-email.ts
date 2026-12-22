export type FeedbackEmail = {
  subject: string;
  text: string;
  replyTo?: string;
};

type FeedbackRow = {
  name: string | null;
  message: string | null;
  reply_to: string | null;
  source: string;
};

type PuzzleFeedbackRow = FeedbackRow & {
  difficulty: string | null;
  liked: number | null;
};

type GameFeedbackRow = FeedbackRow & { page: string | null };

/** Where feedback goes: previews always to Resend's test inbox. */
export function feedbackRecipient(input: {
  appEnv: string;
  submissionsEmail?: string;
}): string {
  if (input.appEnv === "preview") return "delivered@resend.dev";
  if (!input.submissionsEmail) throw new Error("SUBMISSIONS_EMAIL is not set");
  return input.submissionsEmail;
}

/** A rating and/or message about a puzzle; a bare rating is emailed too, as in Deno. */
export function puzzleFeedbackEmail(
  about: string,
  slug: string,
  row: PuzzleFeedbackRow,
): FeedbackEmail {
  const rating = [
    row.difficulty && `difficulty ${row.difficulty}`,
    row.liked !== null && (row.liked === 1 ? "liked" : "not for me"),
  ]
    .filter(Boolean)
    .join(", ");

  return build({
    about,
    rating,
    row,
    page: `/puzzles/${slug}`,
  });
}

/** A message about the game. */
export function gameFeedbackEmail(row: GameFeedbackRow): FeedbackEmail {
  return build({ about: "the game", rating: "", row, page: row.page });
}

function build(input: {
  about: string;
  rating: string;
  row: FeedbackRow;
  page: string | null;
}): FeedbackEmail {
  const { about, rating, row, page } = input;
  const replyTo = row.reply_to ?? undefined;
  const from = `${row.name ?? "anonymous"}${replyTo ? ` <${replyTo}>` : ""}`;

  return {
    subject: rating ? `Rating: ${about}` : `Feedback: ${about}`,
    replyTo,
    text: [
      `About: ${about}`,
      ...(rating ? [`Rating: ${rating}`] : []),
      `From: ${from}`,
      `Source: ${row.source}`,
      ...(page ? [`Page: ${page}`] : []),
      ...(row.message ? ["", row.message] : []),
    ].join("\n"),
  };
}
