# A player sends feedback about the game

Second of three ports of "Rate or send feedback" (parity.md, Feedback). The
high score and profile pages carry a "Send feedback" link in the panel, opening
the same dialog the rating uses at `?dialog=feedback`, without the rating: a
required message and a reply address (or "include my email" for named players).

`POST /feedback` takes a post with no puzzle as feedback about the game and
stores it in the FeedbackDO, answering 303 back to the page with
`?dialog=feedback-sent` or `feedback-failed`. A post that names a puzzle is the
rating flow as before.

## Non-goals

- Emailing: messages sit pending until the outbox PR.
- PostHog's `feedback_sent` event.
- The panel link on pages that don't have it in Deno (puzzle, replay).
