# A player rates a puzzle

First of three ports of "Rate or send feedback" (parity.md, Feedback): this one
is rating a puzzle. The next two are feedback about the game from the high
score and profile pages, and the outbox email that delivers it all.

A player who solved a puzzle can say how it was: difficulty, liked or not, and
an optional line, with a reply address for guests or "include my email" for
named players. The dialog is `?dialog=feedback` on the puzzle and solutions
pages, reached from the celebration's Rate links and the solutions page's "Rate
it" nudge. `POST /feedback` stores it in the PuzzleDO and answers 303 back with
`?dialog=feedback-sent` or `feedback-failed`; a stored rating marks the puzzle
rated in the progress cookie.

The dialog is server-rendered with no island: a plain form and a 303, with JS
or without, as the alignment items ask (no JSON branch). The Deno dialog's
JS-only touches (Send disabled while empty, the reply field appearing with a
message, staying on the page) are dropped; an empty send answers "Not sent".

## Non-goals

- Feedback about the game (no puzzle), and the highscore and profile links: PR 2.
- Emailing: messages and ratings are stored and sit pending until PR 3.
- PostHog's `feedback_sent` event.
