# Harden inputs where they meet storage

Two low-severity findings from a security review of `web/`.

## Bound level in SQL

The level filter on a puzzle's paths was spliced into the SQL text. Callers
allowlist the level, so it was not exploitable, but it was the one place the
database layer interpolated a value. It is now bound like every other value.
Results are unchanged.

## Player names

Names kept newlines, control characters and bidi controls, so a crafted name
could fake lines in the plain-text feedback and submission emails and garble
the high score and solutions pages. Both places that accept a typed name now
remove those characters before the existing trim and 30-character cap. Letters,
marks, spaces and emoji are untouched.

## Non-goals

- Rewriting names already stored.
- Cleaning names carried over by the old app's import, whose check compares them
  verbatim.
