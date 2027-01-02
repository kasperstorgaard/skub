import { assertEquals } from "@std/assert/equals";
import { assertThrows } from "@std/assert/throws";
import { test } from "bun:test";

import {
  applyFeedback,
  deduplicateSolutions,
  identify,
  mergeCandidate,
  nextVariant,
  numberedCandidate,
  parseRating,
  parseSolutionIndex,
  solutionLetter,
  staleAnalysis,
  toggleRouteTag,
  versionNeighbours,
} from "./candidate-review.ts";

test("parseRating accepts a half step", () => {
  const result = parseRating("3.5");

  assertEquals(result, 3.5);
});

test("parseRating accepts the lowest rating", () => {
  const result = parseRating("0.5");

  assertEquals(result, 0.5);
});

test("parseRating rejects zero", () => {
  assertThrows(() => parseRating("0"), Error, "Invalid rating");
});

test("parseRating rejects a rating above five", () => {
  assertThrows(() => parseRating("5.5"), Error, "Invalid rating");
});

test("parseRating rejects a finer step", () => {
  assertThrows(() => parseRating("3.7"), Error, "Invalid rating");
});

test("parseRating rejects an empty value", () => {
  assertThrows(() => parseRating(""), Error, "Invalid rating");
});

test("parseRating rejects a word", () => {
  assertThrows(() => parseRating("great"), Error, "Invalid rating");
});

test("applyFeedback sets the rating and keeps the reasons", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["pretty"] },
    { rating: "4", toggle: null, note: "" },
  );

  assertEquals(result, { rating: 4, reasons: ["pretty"], note: undefined });
});

test("applyFeedback keeps the stored rating when only saving the note", () => {
  const result = applyFeedback(
    { rating: 2.5 },
    { rating: null, toggle: null, note: "Nice corner" },
  );

  assertEquals(result, { rating: 2.5, reasons: [], note: "Nice corner" });
});

test("applyFeedback keeps the stored note when the form has none", () => {
  const result = applyFeedback(
    { rating: 2, note: "Keep me" },
    { rating: null, toggle: "ugly", note: null },
  );

  assertEquals(result.note, "Keep me");
});

test("applyFeedback stores a multi-line note with plain newlines", () => {
  const result = applyFeedback(
    { rating: 2 },
    { rating: null, toggle: null, note: "One\r\nTwo" },
  );

  assertEquals(result.note, "One\nTwo");
});

test("applyFeedback clearing the rating clears reasons and note", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["ugly"], note: "No" },
    { rating: "", toggle: null, note: "No" },
  );

  assertEquals(result, { rating: undefined, reasons: [], note: undefined });
});

test("applyFeedback adds a reason", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["ugly"] },
    { rating: null, toggle: "clumped", note: "" },
  );

  assertEquals(result.reasons, ["ugly", "clumped"]);
});

test("applyFeedback removes a reason already set", () => {
  const result = applyFeedback(
    { rating: 2, reasons: ["ugly", "clumped"] },
    { rating: null, toggle: "ugly", note: "" },
  );

  assertEquals(result.reasons, ["clumped"]);
});

test("applyFeedback rejects an unknown reason", () => {
  assertThrows(
    () => applyFeedback({ rating: 2 }, { rating: null, toggle: "x", note: "" }),
    Error,
    "Invalid reason",
  );
});

test("toggleRouteTag adds a tag to a new route", () => {
  const result = toggleRouteTag({}, "A1B1", "unique");

  assertEquals(result, { A1B1: ["unique"] });
});

test("toggleRouteTag leaves other routes alone", () => {
  const result = toggleRouteTag(
    { solutionTags: { C1C2: ["boring"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, { C1C2: ["boring"], A1B1: ["unique"] });
});

test("toggleRouteTag removes a tag already set", () => {
  const result = toggleRouteTag(
    { solutionTags: { A1B1: ["unique", "boring"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, { A1B1: ["boring"] });
});

test("toggleRouteTag drops an emptied route", () => {
  const result = toggleRouteTag(
    { solutionTags: { A1B1: ["unique"], C1C2: ["boring"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, { C1C2: ["boring"] });
});

test("toggleRouteTag turns an empty map into undefined", () => {
  const result = toggleRouteTag(
    { solutionTags: { A1B1: ["unique"] } },
    "A1B1",
    "unique",
  );

  assertEquals(result, undefined);
});

test("toggleRouteTag rejects an unknown tag", () => {
  assertThrows(() => toggleRouteTag({}, "A1B1", "x"), Error, "Invalid tag");
});

test("parseSolutionIndex reads a route", () => {
  const result = parseSolutionIndex("2", 3);

  assertEquals(result, 2);
});

test("parseSolutionIndex is null when absent", () => {
  const result = parseSolutionIndex(null, 3);

  assertEquals(result, null);
});

test("parseSolutionIndex is null past the last route", () => {
  const result = parseSolutionIndex("3", 3);

  assertEquals(result, null);
});

test("parseSolutionIndex is null for a negative index", () => {
  const result = parseSolutionIndex("-1", 3);

  assertEquals(result, null);
});

test("parseSolutionIndex is null for a non-integer", () => {
  const result = parseSolutionIndex("1.5", 3);

  assertEquals(result, null);
});

test("solutionLetter starts at a", () => {
  const result = solutionLetter(0);

  assertEquals(result, "a");
});

test("solutionLetter ends the alphabet at z", () => {
  const result = solutionLetter(25);

  assertEquals(result, "z");
});

test("solutionLetter continues with aa after z", () => {
  const result = solutionLetter(26);

  assertEquals(result, "aa");
});

test("solutionLetter counts on to ab", () => {
  const result = solutionLetter(27);

  assertEquals(result, "ab");
});

test("deduplicateSolutions keeps solutions with different moves", () => {
  const result = deduplicateSolutions([
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
    [
      [
        { x: 0, y: 0 },
        { x: 0, y: 7 },
      ],
    ],
  ]);

  assertEquals(result.length, 2);
});

test("deduplicateSolutions groups the same moves in another order", () => {
  const result = deduplicateSolutions([
    [
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
      [
        { x: 1, y: 1 },
        { x: 1, y: 7 },
      ],
    ],
    [
      [
        { x: 1, y: 1 },
        { x: 1, y: 7 },
      ],
      [
        { x: 0, y: 0 },
        { x: 7, y: 0 },
      ],
    ],
  ]);

  assertEquals(result.length, 1);
});

test("versionNeighbours finds the previous version", () => {
  const result = versionNeighbours(["erik", "erik-b", "erik-c"], "erik-c");

  assertEquals(result.previous, "erik-b");
});

test("versionNeighbours finds the next version", () => {
  const result = versionNeighbours(["erik", "erik-b", "erik-c"], "erik-b");

  assertEquals(result.next, "erik-c");
});

test("versionNeighbours has no previous for the base", () => {
  const result = versionNeighbours(["erik", "erik-b"], "erik");

  assertEquals(result.previous, null);
});

test("versionNeighbours has no next for the last version", () => {
  const result = versionNeighbours(["erik", "erik-b"], "erik-b");

  assertEquals(result.next, null);
});

test("versionNeighbours ignores other families", () => {
  const result = versionNeighbours(["erik", "erik-b", "hans"], "erik-b");

  assertEquals(result.next, null);
});

test("nextVariant takes the first free letter", () => {
  const result = nextVariant({ name: "Erik", slug: "erik" }, [
    "erik",
    "erik-b",
  ]);

  assertEquals(result, { name: "Erik-c", slug: "erik-c" });
});

test("nextVariant forks a variant from its base", () => {
  const result = nextVariant({ name: "Erik-b", slug: "erik-b" }, ["erik"]);

  assertEquals(result, { name: "Erik-b", slug: "erik-b" });
});

test("nextVariant is null once the letters run out", () => {
  const taken = ["erik", ..."bcdefghijklmnopqrstuvwxyz"].map(
    (l) => `erik-${l}`,
  );

  const result = nextVariant({ name: "Erik", slug: "erik" }, taken);

  assertEquals(result, null);
});

test("numberedCandidate takes one past the highest number", () => {
  const result = numberedCandidate(["candidate-3", "erik"]);

  assertEquals(result, { name: "candidate-4", slug: "candidate-4" });
});

test("identify numbers an unnamed draft", () => {
  const draft = {
    name: "",
    slug: "",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };

  const result = identify(draft, { corpus: null, stored: null, slugs: [] });

  assertEquals(result, {
    name: "candidate-1",
    slug: "candidate-1",
    source: "edited",
  });
});

test("identify keeps an unchanged corpus board's name and source", () => {
  const draft = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };
  const corpus = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };

  const result = identify(draft, { corpus, stored: null, slugs: [] });

  assertEquals(result, { name: "Erik", slug: "erik", source: "corpus" });
});

test("identify keeps an unchanged stored candidate without a source", () => {
  const draft = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };
  const stored = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };

  const result = identify(draft, { corpus: null, stored, slugs: ["erik"] });

  assertEquals(result, { name: "Erik", slug: "erik" });
});

test("identify forks a changed stored board to the next variant", () => {
  const draft = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 2, y: 2 },
    },
  };
  const stored = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };

  const result = identify(draft, { corpus: null, stored, slugs: ["erik"] });

  assertEquals(result, { name: "Erik-b", slug: "erik-b", source: "edited" });
});

test("identify forks a changed corpus board to the next variant", () => {
  const draft = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 2, y: 2 },
    },
  };
  const corpus = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };

  const result = identify(draft, { corpus, stored: null, slugs: [] });

  assertEquals(result, { name: "Erik-b", slug: "erik-b", source: "edited" });
});

test("identify numbers a named draft with nothing to match", () => {
  const draft = {
    name: "Nova",
    slug: "nova",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };

  const result = identify(draft, {
    corpus: null,
    stored: null,
    slugs: ["candidate-2"],
  });

  assertEquals(result, {
    name: "candidate-3",
    slug: "candidate-3",
    source: "edited",
  });
});

test("identify numbers a changed board once the variants run out", () => {
  const draft = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 2, y: 2 },
    },
  };
  const stored = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  };
  const slugs = ["erik", ..."bcdefghijklmnopqrstuvwxyz"].map(
    (l) => `erik-${l}`,
  );

  const result = identify(draft, { corpus: null, stored, slugs });

  assertEquals(result, {
    name: "candidate-1",
    slug: "candidate-1",
    source: "edited",
  });
});

test("staleAnalysis is true without a stored entry", () => {
  const result = staleAnalysis(null, {
    pieces: [],
    walls: [],
    holes: [],
    portals: [],
    destination: { x: 1, y: 1 },
  });

  assertEquals(result, true);
});

test("staleAnalysis is true for an entry never analysed", () => {
  const result = staleAnalysis(
    {
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 1, y: 1 },
      },
    },
    {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
  );

  assertEquals(result, true);
});

test("staleAnalysis is true when the board changed", () => {
  const stored = {
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
    solutions: ["a1h1"],
  };

  const result = staleAnalysis(stored, {
    pieces: [],
    walls: [],
    holes: [],
    portals: [],
    destination: { x: 2, y: 2 },
  });

  assertEquals(result, true);
});

test("staleAnalysis is false for a current analysis of the same board", () => {
  const stored = {
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
    solutions: ["a1h1"],
  };

  const result = staleAnalysis(stored, {
    pieces: [],
    walls: [],
    holes: [],
    portals: [],
    destination: { x: 1, y: 1 },
  });

  assertEquals(result, false);
});

test("mergeCandidate keeps the stored rating", () => {
  const stored = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
    createdAt: new Date("2026-12-01"),
    difficulty: "medium" as const,
    minMoves: 0,
    number: 0,
    rating: 4,
  };

  const result = mergeCandidate(
    {
      name: "Erik",
      slug: "erik",
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 1, y: 1 },
      },
      createdAt: new Date("2026-12-01"),
      difficulty: "medium" as const,
      minMoves: 0,
      number: 0,
    },
    stored,
  );

  assertEquals(result.rating, 4);
});

test("mergeCandidate keeps the stored creation date", () => {
  const stored = {
    name: "Erik",
    slug: "erik",
    board: {
      pieces: [],
      walls: [],
      holes: [],
      portals: [],
      destination: { x: 1, y: 1 },
    },
    difficulty: "medium" as const,
    minMoves: 0,
    number: 0,
    createdAt: new Date("2026-01-01"),
  };

  const result = mergeCandidate(
    {
      name: "Erik",
      slug: "erik",
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 1, y: 1 },
      },
      createdAt: new Date("2026-12-01"),
      difficulty: "medium" as const,
      minMoves: 0,
      number: 0,
    },
    stored,
  );

  assertEquals(result.createdAt, new Date("2026-01-01"));
});

test("mergeCandidate drops the editor's zero number", () => {
  const result = mergeCandidate(
    {
      name: "Erik",
      slug: "erik",
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 1, y: 1 },
      },
      createdAt: new Date("2026-12-01"),
      difficulty: "medium" as const,
      minMoves: 0,
      number: 0,
    },
    null,
  );

  assertEquals(result.number, undefined);
});

test("mergeCandidate marks a new entry generated without a source", () => {
  const result = mergeCandidate(
    {
      name: "Erik",
      slug: "erik",
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 1, y: 1 },
      },
      createdAt: new Date("2026-12-01"),
      difficulty: "medium" as const,
      minMoves: 0,
      number: 0,
    },
    null,
  );

  assertEquals(result.source, "generated");
});

test("mergeCandidate derives the difficulty from the move count", () => {
  const result = mergeCandidate(
    {
      name: "Erik",
      slug: "erik",
      board: {
        pieces: [],
        walls: [],
        holes: [],
        portals: [],
        destination: { x: 1, y: 1 },
      },
      createdAt: new Date("2026-12-01"),
      difficulty: "medium" as const,
      minMoves: 12,
      number: 0,
    },
    null,
  );

  assertEquals(result.difficulty, "hard");
});
