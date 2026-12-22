# Feedback is emailed

Ratings and messages already sit `pending` in the PuzzleDO and the FeedbackDO.
This makes both DOs' outboxes deliver them: each pending row becomes one email
through Resend to `SUBMISSIONS_EMAIL`, in the format the Deno app sends today
(decision 58).

- Deno emails a bare rating too (subject `Rating: <puzzle>`), so the port does
  as well.
- Design's outbox applies unchanged: a flag column and alarm, 3 attempts, then
  stopped and still pending. The Resend `Idempotency-Key` is the row id, so a
  retry after a lost response does not send twice.
- Rows stored before this lands are marked delivered by a new migration step on
  both objects, so the first drain emails nothing old.
- Previews send to `delivered@resend.dev`. Production needs the `RESEND_API_KEY`
  and `SUBMISSIONS_EMAIL` secrets; without the key a deployed drain fails and
  the rows stay pending, while local dev skips sending (as Deno does).

Non-goals: puzzle display names in the email (the DO knows the slug), tracking.
