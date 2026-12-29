# The Pathfinder mark is a flag of its own in a solve's score

Item 11 of `docs/cloudflare-move/stars.md`, first half. In the code a solve's
score was a list of kinds, `solve`, `perfect` and `first`, so the Pathfinder
mark sat among the stars and every reader had to filter it out. It is now
`{ stars, pioneer }`: the stars a solve earned, and whether it is a first-found
path.

The shape changes in code only. Points, ranks, the progress cookie's bits and
version, the store columns, the `puzzle_solved` event and `?pioneer=1` stay as
they were; the stores and the cookie translate at their edges, as they already
did. Flash is not a marker in the new shape: an old Flash solve is one ordinary
solve star.

Non-goals: turning the stars into a count (the next PR), and any change to the
stores or to what the top level earns (items 12 to 15).
