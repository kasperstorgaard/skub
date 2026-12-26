# A new player can name themselves offline

PR 10 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Offline solution dialog",
decision 77).

## Problem

A player without a name who solves a puzzle offline gets no dialog, and the
solve only lives in the page's address. Every new player starts without a name.

## Approach

The offline puzzle page treats a solved address as the server does: without a
name, it shows the name form. Saving puts the solve on the device with the name
in it, and the "Saved on this device" dialog follows. The server takes the name
from the solve when it arrives, as it does online.

Until then the name is waiting too. The next puzzle solved offline uses it
instead of asking again: the first name waiting is the one that sticks.

A name typed again, say after the first was sent but before a page has loaded,
doesn't split the player in two: the server stores the solve under the name they
already have.

## Non-goals

- A solve on a page loaded before the player had a name: it stays in the
  address, and reloading online offers to save it. It isn't posted on arrival,
  as a solved address can be someone else's shared link.
- The server's own name form when the connection drops while it is open: it is
  still a plain form, and lands on offline Home.
- Showing the waiting name elsewhere, such as the profile.
