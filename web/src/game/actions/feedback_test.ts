import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  getFeedbackCloseHref,
  getFeedbackHref,
  getFeedbackSource,
  getFeedbackStep,
  getSender,
  parseFeedback,
  toEmail,
  toReturnHref,
} from "@/game/actions/feedback.ts";

test("toEmail: keeps an address", () => {
  const result = toEmail(" me@skub.test ");
  assertEquals(result, "me@skub.test");
});

test("toEmail: drops what is not one", () => {
  const result = toEmail("not an address");
  assertEquals(result, undefined);
});

test("toReturnHref: keeps a path on the same origin", () => {
  const result = toReturnHref(
    "/puzzles/karla?moves=a",
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, "/puzzles/karla?moves=a");
});

test("toReturnHref: reads a full same-origin URL as its path", () => {
  const result = toReturnHref(
    "https://skub.test/profile",
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, "/profile");
});

test("toReturnHref: another origin goes home", () => {
  const result = toReturnHref(
    "https://elsewhere.test/",
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, "/");
});

test("toReturnHref: a path that normalises to another origin goes home", () => {
  const result = toReturnHref(
    "/.//evil.com",
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, "/");
});

test("toReturnHref: nothing goes home", () => {
  const result = toReturnHref(null, new URL("https://skub.test/puzzles/karla"));
  assertEquals(result, "/");
});

test("toReturnHref: an unparsable value goes home", () => {
  const result = toReturnHref(
    "http://",
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, "/");
});

test("toReturnHref: an oversized address goes home", () => {
  const result = toReturnHref(
    `/puzzles/karla?moves=${"a".repeat(4096)}`,
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, "/");
});

test("parseFeedback: cuts a long id", () => {
  const form = new FormData();
  form.set("id", "x".repeat(100));

  const result = parseFeedback(
    form,
    new URL("https://skub.test/puzzles/karla"),
  );

  assertEquals(result.id.length, 64);
});

test("parseFeedback: reads the rating, message and puzzle", () => {
  const form = new FormData();
  form.set("id", "a");
  form.set("slug", "karla");
  form.set("difficulty", "hard");
  form.set("message", "  Nice  ");
  const result = parseFeedback(
    form,
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result, {
    slug: "karla",
    id: "a",
    rating: { difficulty: "hard" },
    message: "Nice",
    source: "panel",
    email: undefined,
    includeEmail: false,
    returnHref: "/",
  });
});

test("parseFeedback: keeps a known source", () => {
  const form = new FormData();
  form.set("id", "a");
  form.set("source", "nudge");
  const result = parseFeedback(
    form,
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result.source, "nudge");
});

test("parseFeedback: cuts a long message", () => {
  const form = new FormData();
  form.set("id", "a");
  form.set("message", "x".repeat(2500));
  const result = parseFeedback(
    form,
    new URL("https://skub.test/puzzles/karla"),
  );
  assertEquals(result.message.length, 2000);
});

test("getSender: a named player who keeps the box checked is named, with a reply address", () => {
  const result = getSender(
    { name: "Ada", email: "ada@skub.test" },
    { message: "Hi", includeEmail: true },
  );
  assertEquals(result, { name: "Ada", replyTo: "ada@skub.test" });
});

test("getSender: a named player who unchecks the box is anonymous", () => {
  const result = getSender(
    { name: "Ada", email: "ada@skub.test" },
    { message: "Hi", includeEmail: false },
  );
  assertEquals(result, { name: undefined, replyTo: undefined });
});

test("getSender: a bare rating is named, with nothing to reply to", () => {
  const result = getSender(
    { name: "Ada", email: "ada@skub.test" },
    { message: "", includeEmail: false },
  );
  assertEquals(result, { name: "Ada", replyTo: undefined });
});

test("getSender: a guest's typed address is the reply address", () => {
  const result = getSender(
    { name: "Ada" },
    { message: "Hi", email: "ada@skub.test", includeEmail: false },
  );
  assertEquals(result, { name: "Ada", replyTo: "ada@skub.test" });
});

test("getFeedbackHref: asks over the board, with where it came from", () => {
  const result = getFeedbackHref("/puzzles/karla?moves=a", "ask", "nudge");
  assertEquals(result, "/puzzles/karla?moves=a&dialog=feedback&from=nudge");
});

test("getFeedbackHref: an answer drops where it came from", () => {
  const result = getFeedbackHref("/puzzles/karla?from=nudge", "sent");
  assertEquals(result, "/puzzles/karla?dialog=feedback-sent");
});

test("getFeedbackCloseHref: the page as it was", () => {
  const result = getFeedbackCloseHref(
    "https://skub.test/puzzles/karla?moves=a&dialog=feedback&from=nudge",
  );
  assertEquals(result, "/puzzles/karla?moves=a");
});

test("getFeedbackStep: asking", () => {
  const result = getFeedbackStep(new URL("https://skub.test/?dialog=feedback"));
  assertEquals(result, "ask");
});

test("getFeedbackStep: sent", () => {
  const result = getFeedbackStep(
    new URL("https://skub.test/?dialog=feedback-sent"),
  );
  assertEquals(result, "sent");
});

test("getFeedbackStep: failed", () => {
  const result = getFeedbackStep(
    new URL("https://skub.test/?dialog=feedback-failed"),
  );
  assertEquals(result, "failed");
});

test("getFeedbackStep: no dialog", () => {
  const result = getFeedbackStep(new URL("https://skub.test/"));
  assertEquals(result, undefined);
});

test("getFeedbackSource: reads from", () => {
  const result = getFeedbackSource(new URL("https://skub.test/?from=prompted"));
  assertEquals(result, "prompted");
});

test("getFeedbackSource: defaults to the panel", () => {
  const result = getFeedbackSource(new URL("https://skub.test/?from=other"));
  assertEquals(result, "panel");
});
