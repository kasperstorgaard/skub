type Attachment = {
  filename: string;
  content: string;
};

type Email = {
  from: string;
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  attachments?: Attachment[];
};

/** Whether email can be sent here; features that send hide without it. */
export const canSendEmail = Deno.env.has("RESEND_API_KEY");

/** Whether built puzzles can be sent in: they're emailed to `SUBMISSIONS_EMAIL`. */
export const canSubmitPuzzles = canSendEmail &&
  Deno.env.has("SUBMISSIONS_EMAIL");

// Branch deploys run the e2e suite: Resend's test inbox, not ours.
const isBranchDeploy = Deno.env.get("DENO_TIMELINE")?.startsWith("git-branch/");

/** Sends an email through Resend's HTTP API. */
export async function sendEmail(email: Email): Promise<void> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: email.from,
      to: isBranchDeploy ? "delivered@resend.dev" : email.to,
      subject: email.subject,
      text: email.text,
      reply_to: email.replyTo,
      attachments: email.attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: btoa(String.fromCodePoint(
          ...new TextEncoder().encode(attachment.content),
        )),
      })),
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
  }
}

/** An optional address typed into a form; anything unlike one is dropped. */
export function toEmail(value: FormDataEntryValue | null) {
  const email = value?.toString().trim() ?? "";
  return /^[^\s@]+@[^\s@]+$/.test(email) && email.length <= 254
    ? email
    : undefined;
}
