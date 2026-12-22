import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { submissionEmail } from "./submission-email.ts";

test("a board with a message and a reply address is emailed in full", () => {
  const result = submissionEmail({
    name: "Ada",
    reply_to: "ada@example.com",
    message: "Try this one",
    puzzle_name: "Corner turn",
    puzzle_slug: "corner-turn",
    min_moves: 2,
    markdown: "# Corner turn",
  });
  assertEquals(result, {
    from: "Skub <submissions@skub.app>",
    subject: "Puzzle submission: Corner turn",
    replyTo: "ada@example.com",
    text: [
      "Name: Corner turn",
      "Moves: 2",
      "From: Ada <ada@example.com>",
      "",
      "Message:",
      "Try this one",
      "",
      "# Corner turn",
    ].join("\n"),
    attachments: [{ filename: "corner-turn.md", content: "# Corner turn" }],
  });
});

test("an anonymous, unnamed, unsolved board is emailed bare", () => {
  const result = submissionEmail({
    name: null,
    reply_to: null,
    message: "",
    puzzle_name: "",
    puzzle_slug: "",
    min_moves: 0,
    markdown: "# Untitled",
  });
  assertEquals(result, {
    from: "Skub <submissions@skub.app>",
    subject: "Puzzle submission: Untitled",
    replyTo: undefined,
    text: [
      "Name: Untitled",
      "Moves: unknown",
      "From: anonymous",
      "",
      "# Untitled",
    ].join("\n"),
    attachments: [{ filename: "submission.md", content: "# Untitled" }],
  });
});

test("an empty name is emailed as anonymous", () => {
  const result = submissionEmail({
    name: "",
    reply_to: null,
    message: "",
    puzzle_name: "Corner turn",
    puzzle_slug: "corner-turn",
    min_moves: 2,
    markdown: "# Corner turn",
  });
  assertEquals(result.text.split("\n")[2], "From: anonymous");
});
