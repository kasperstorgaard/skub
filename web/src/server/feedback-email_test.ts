import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import {
  feedbackRecipient,
  gameFeedbackEmail,
  puzzleFeedbackEmail,
} from "./feedback-email.ts";

test("previews send to Resend's test inbox", () => {
  const result = feedbackRecipient({
    appEnv: "preview",
    submissionsEmail: "me@skub.app",
  });
  assertEquals(result, "delivered@resend.dev");
});

test("production sends to the submissions address", () => {
  const result = feedbackRecipient({
    appEnv: "production",
    submissionsEmail: "me@skub.app",
  });
  assertEquals(result, "me@skub.app");
});

test("production without an address throws", () => {
  assertThrows(() => feedbackRecipient({ appEnv: "production" }));
});

test("a bare rating is a Rating email", () => {
  const result = puzzleFeedbackEmail("Puzzle One", "no-1", {
    name: null,
    message: null,
    reply_to: null,
    source: "prompted",
    difficulty: "hard",
    liked: 0,
  });
  assertEquals(result, {
    subject: "Rating: Puzzle One",
    replyTo: undefined,
    text: [
      "About: Puzzle One",
      "Rating: difficulty hard, not for me",
      "From: anonymous",
      "Source: prompted",
      "Page: /puzzles/no-1",
    ].join("\n"),
  });
});

test("a puzzle message names the sender and replies to them", () => {
  const result = puzzleFeedbackEmail("Puzzle One", "no-1", {
    name: "Ada",
    message: "Lovely",
    reply_to: "ada@example.com",
    source: "nudge",
    difficulty: null,
    liked: null,
  });
  assertEquals(result, {
    subject: "Feedback: Puzzle One",
    replyTo: "ada@example.com",
    text: [
      "About: Puzzle One",
      "From: Ada <ada@example.com>",
      "Source: nudge",
      "Page: /puzzles/no-1",
      "",
      "Lovely",
    ].join("\n"),
  });
});

test("game feedback is about the game and keeps its page", () => {
  const result = gameFeedbackEmail({
    name: null,
    message: "Hi",
    reply_to: null,
    source: "panel",
    page: "/highscore",
  });
  assertEquals(
    result.text,
    [
      "About: the game",
      "From: anonymous",
      "Source: panel",
      "Page: /highscore",
      "",
      "Hi",
    ].join("\n"),
  );
});

test("a liked rating reads liked", () => {
  const result = puzzleFeedbackEmail("Puzzle One", "no-1", {
    name: null,
    message: null,
    reply_to: null,
    source: "panel",
    difficulty: null,
    liked: 1,
  });
  assertEquals(result.text.split("\n")[1], "Rating: liked");
});
