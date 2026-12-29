# An old Flash solve is one ordinary star

Kasper: "flash stars should die, I have seen basically 0 adoption." An old
Flash solve now shows and counts as an ordinary one-star solve. The pearl star,
its label and its own place in counts are gone from everything a player sees.

Points do not change: a Flash solve was worth 50, as a solve is, and a full
solve still replaces it. The Flash kind is deleted from `ScoreKind`; stored
rows and old cookies are read as one solve where they are read, and the Deno
backup import and its continuity check read a Flash solve the same way.

No store migration: the `flash` columns stay and keep meaning "played from the
Flash start", so those moves stay out of bests and first-found paths.

Not here: Flash replays and the list on solutions pages, `game/levels.ts`,
`game/old-link.ts`, `game/solution-replay.ts`, promotion's Flash starts and the
`flashStart` field.
