# A new player solves the tutorial

First of three PRs porting the Tutorial flows (replay and the nudges follow).

## Intent

`/puzzles/tutorial` walks a new player through Skub: a welcome, how the pieces
slide, then the board itself to solve. A solved board shows "You found a
solution" with "I'm ready", which sets the beginner skill level and goes home.

## Approach

- A static tutorial page beside `[slug]`, reusing `PuzzleRoot` with a readonly
  board until "Try it" (`?mode=solve`).
- The dialog step is derived from the URL (`?tutorial_step=`) and the board:
  a solved board always shows the solved step. Steps are plain links.
- A solve made with JS posts a form (`submitForm`, no JSON branch) that sets the
  beginner level and lands on the solved board; "I'm ready" posts the same URL
  without moves.

## Non-goals

The replay ("Show me") and the nudges on Home and puzzle pages come next.
Tracking `tutorial_completed` waits for the tracking port.
