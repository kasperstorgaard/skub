# A DO migrates before its outbox reads a new table

## Problem

A Durable Object's constructor asks its outbox sources when the next row is due,
which queries each source's table. An object written before a new source was
added has no such table until its next write migrates it, so the constructor
throws and the object is unreachable.

## Approach

The constructor brings an already-written object's tables up to date before it
queries the sources. An unwritten object is still left alone: nothing is created
by a read.

## Non-goals

- No unit test: the constructor is Durable Object wiring with no pure seam, and
  the testing skill leaves SQL and DO wiring to e2e.
