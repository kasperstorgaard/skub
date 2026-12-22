const FROM = "Skub <feedback@skub.app>";

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  /** Resend dedupes on it for 24 h, so a retry after a lost response sends once. */
  idempotencyKey: string;
};

/** Sends through Resend's HTTP API; a non-2xx answer throws, for the outbox to retry. */
export async function sendEmail(
  apiKey: string,
  email: OutgoingEmail,
): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": email.idempotencyKey,
    },
    body: JSON.stringify({
      from: FROM,
      to: email.to,
      subject: email.subject,
      text: email.text,
      reply_to: email.replyTo,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
  }
}
