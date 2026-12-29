import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { readWithRetry, shouldRetry } from "@/db/retry.ts";

test("a retryable error is retried", () => {
  const result = shouldRetry(
    Object.assign(new Error("reset"), { retryable: true }),
  );
  assertEquals(result, true);
});

test("a retryable but overloaded error is not retried", () => {
  const result = shouldRetry(
    Object.assign(new Error("busy"), { retryable: true, overloaded: true }),
  );
  assertEquals(result, false);
});

test("an overloaded error that is not retryable is not retried", () => {
  const result = shouldRetry(
    Object.assign(new Error("busy"), { overloaded: true }),
  );
  assertEquals(result, false);
});

test("a plain error is not retried", () => {
  const result = shouldRetry(new Error("bug"));
  assertEquals(result, false);
});

test("an error marked not retryable is not retried", () => {
  const result = shouldRetry(
    Object.assign(new Error("bug"), { retryable: false }),
  );
  assertEquals(result, false);
});

test("a truthy but non-true retryable flag is not retried", () => {
  const result = shouldRetry({ retryable: "yes" });
  assertEquals(result, false);
});

test("a plain object marked retryable is retried", () => {
  const result = shouldRetry({ retryable: true });
  assertEquals(result, true);
});

test("undefined is not retried", () => {
  const result = shouldRetry(undefined);
  assertEquals(result, false);
});

test("null is not retried", () => {
  const result = shouldRetry(null);
  assertEquals(result, false);
});

test("a string is not retried", () => {
  const result = shouldRetry("retryable");
  assertEquals(result, false);
});

test("a read that fails transiently returns the retried value", async () => {
  let made = 0;
  const result = await readWithRetry(
    () => {
      made += 1;
      const attempt = made;
      return {
        read: () =>
          attempt === 1
            ? Promise.reject(
                Object.assign(new Error("reset"), { retryable: true }),
              )
            : Promise.resolve("ok"),
      };
    },
    (stub) => stub.read(),
  );
  assertEquals(result, "ok");
});

test("a transient failure makes a second stub", async () => {
  let made = 0;
  await readWithRetry(
    () => {
      made += 1;
      const attempt = made;
      return {
        read: () =>
          attempt === 1
            ? Promise.reject(
                Object.assign(new Error("reset"), { retryable: true }),
              )
            : Promise.resolve("ok"),
      };
    },
    (stub) => stub.read(),
  );
  assertEquals(made, 2);
});

test("an overloaded failure is thrown", async () => {
  const error = Object.assign(new Error("busy"), {
    retryable: true,
    overloaded: true,
  });
  const result = await readWithRetry(
    () => ({ read: () => Promise.reject(error) }),
    (stub) => stub.read(),
  ).catch((thrown: unknown) => thrown);
  assertEquals(result, error);
});

test("an overloaded failure makes one stub", async () => {
  let made = 0;
  const error = Object.assign(new Error("busy"), {
    retryable: true,
    overloaded: true,
  });
  await readWithRetry(
    () => {
      made += 1;
      return { read: () => Promise.reject(error) };
    },
    (stub) => stub.read(),
  ).catch(() => undefined);
  assertEquals(made, 1);
});

test("a non-retryable failure makes one stub", async () => {
  let made = 0;
  await readWithRetry(
    () => {
      made += 1;
      return { read: () => Promise.reject(new Error("bug")) };
    },
    (stub) => stub.read(),
  ).catch(() => undefined);
  assertEquals(made, 1);
});

test("a second failure throws the second error", async () => {
  let made = 0;
  const result = await readWithRetry(
    () => {
      made += 1;
      const error = Object.assign(new Error(`reset ${made}`), {
        retryable: true,
      });
      return { read: () => Promise.reject(error) };
    },
    (stub) => stub.read(),
  ).catch((thrown: unknown) => thrown);
  assertEquals(result instanceof Error && result.message, "reset 2");
});
