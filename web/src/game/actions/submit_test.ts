import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  canSubmit,
  getSubmitCloseHref,
  getSubmitHref,
  getSubmitSender,
  getSubmitStep,
  parseSubmission,
} from "@/game/actions/submit.ts";

test("parseSubmission: reads the form and trims the message", () => {
  const form = new FormData();
  form.set("id", "s1");
  form.set("markdown", "# Corner turn");
  form.set("message", "  Try this one  ");
  form.set("email", "ada@example.com");

  const result = parseSubmission(form);

  assertEquals(result, {
    id: "s1",
    markdown: "# Corner turn",
    message: "Try this one",
    email: "ada@example.com",
    includeEmail: false,
  });
});

test("parseSubmission: a ticked box includes the address", () => {
  const form = new FormData();
  form.set("id", "s1");
  form.set("markdown", "# Corner turn");
  form.set("include_email", "on");

  const result = parseSubmission(form);

  assertEquals(result?.includeEmail, true);
});

test("parseSubmission: an oversized board is refused", () => {
  const form = new FormData();
  form.set("id", "s1");
  form.set("markdown", "x".repeat(16_385));

  const result = parseSubmission(form);

  assertEquals(result, null);
});

test("parseSubmission: cuts a long id", () => {
  const form = new FormData();
  form.set("id", "x".repeat(100));
  form.set("markdown", "# Corner turn");

  const result = parseSubmission(form);

  assertEquals(result?.id.length, 64);
});

test("getSubmitSender: a player who ticks the box is named and replied to", () => {
  const result = getSubmitSender(
    { name: "Ada", email: "ada@example.com" },
    { includeEmail: true },
  );
  assertEquals(result, { name: "Ada", replyTo: "ada@example.com" });
});

test("getSubmitSender: a player who unticks it is anonymous", () => {
  const result = getSubmitSender(
    { name: "Ada", email: "ada@example.com" },
    { includeEmail: false },
  );
  assertEquals(result, { name: undefined, replyTo: undefined });
});

test("getSubmitSender: a guest is replied to at the address they typed", () => {
  const result = getSubmitSender(
    { name: "Ada" },
    { email: "typed@example.com", includeEmail: false },
  );
  assertEquals(result, { name: "Ada", replyTo: "typed@example.com" });
});

test("getSubmitHref: sets the step on the editor", () => {
  const result = getSubmitHref("/puzzles/build?active=1", "sent");
  assertEquals(result, "/puzzles/build?active=1&submit=sent");
});

test("getSubmitCloseHref: drops the step", () => {
  const result = getSubmitCloseHref("/puzzles/build?submit=compose&active=1");
  assertEquals(result, "/puzzles/build?active=1");
});

test("getSubmitStep: reads a step", () => {
  const result = getSubmitStep(new URL("https://skub.test/p?submit=failed"));
  assertEquals(result, "failed");
});

test("getSubmitStep: an unknown step is none", () => {
  const result = getSubmitStep(new URL("https://skub.test/p?submit=other"));
  assertEquals(result, undefined);
});

test("canSubmit: a solved board can be sent", () => {
  const result = canSubmit({ minMoves: 2 });
  assertEquals(result, true);
});

test("canSubmit: a board whose solve ran out of budget can be sent", () => {
  const result = canSubmit(
    { minMoves: 0 },
    { type: "error", reason: "budget", message: "too deep" },
  );
  assertEquals(result, true);
});

test("canSubmit: an unsolved board cannot", () => {
  const result = canSubmit({ minMoves: 0 }, { type: "waiting" });
  assertEquals(result, false);
});
