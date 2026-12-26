# Offline Home shows what you can play

PR 7 of the offline stack
([plan](specs/526-feat-offline-plan.md), design.md "Offline Home", decisions 77
and 78).

## Problem

Offline Home is Home as it was, with a line on top. Its links look fine, but
most lead straight back to it, and the puzzles that do work aren't listed.

## Approach

Offline Home keeps Home's shape, and one rule decides its links: a link to a
page the device can't open is dimmed and can't be tapped. That covers the cards
whose puzzle isn't on the device, high score, profile, the tutorial and the
panel's own links.

- **"On this device"** replaces "All puzzles": a plain list of the day's
  unsolved puzzles whose files are saved, without the two on the cards and
  without those solved offline and waiting to be sent.
- **Back online,** the links work again, and the line on top says so and links
  to the page the player was going to, or to all puzzles if that was Home.
- **The cookie banner is hidden** on both offline pages: its answer can't be
  sent.

The design had a dialog offering the way back. A line does the same without
covering a list the player may be choosing from.

## Non-goals

- How many solves are waiting (PR 9).
- A longer list, once the other puzzles are on the device (PR 6).
