# A player submits a board

## Problem

The Deno editor lets a player send in a solved board: "Send it in" opens a
compose dialog (optional message, optional reply address), the board is emailed
to `SUBMISSIONS_EMAIL`, and the player sees "Puzzle sent" or "Puzzle not sent".
Rollout step 4.6 ports it to `web/`.

## Approach

- **Sub-state, not dialog** ([decision 59](docs/cloudflare-move/decisions.md#59-pages-have-sub-states-not-dialogs)):
  the editor reads `?submit=compose|sent|failed`, as in Deno. Compose opens only
  once the board is solved (or the solve ran out of budget), as in Deno.
- **`POST /puzzles/build/submit`** takes the form (the board's markdown, an
  optional message and reply address, a client-made id) and answers 303 to
  `/puzzles/build?submit=sent` or `failed`. An unreadable board is `failed`.
- **Stored, then emailed from an outbox**, like feedback: the submission is a
  row in the FeedbackDO (the one inbox object: "written once per message and
  emailed through its outbox", design.md), flagged pending; its alarm sends the
  email through Resend to `SUBMISSIONS_EMAIL` (previews: `delivered@resend.dev`),
  in Deno's format with the board attached as `<slug>.md`.
  Why not send in the request: rule 4 wants a write that is safe to replay and
  answers a 303; the client-made id makes a redelivered post one row and one
  email (Resend idempotency key), and a Resend blip is retried by the outbox
  instead of losing the board. Nothing shipped is lost: every submission is kept.
- **"Sent" means received**, as for feedback: the player is thanked once the
  board is stored; "failed" is an unreadable board or a failed store write.
  Delivery failures are retried (3 attempts) and logged, not shown.

## Non-goals

- Analytics (`puzzle_submitted`): the new app has no tracking yet.
- Hiding the button when email is not configured (Deno's `canSubmitPuzzles`):
  every environment can store the row.
- Rate limiting, as in Deno.
