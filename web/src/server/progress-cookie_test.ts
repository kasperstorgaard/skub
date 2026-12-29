import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getProgressCookie, signProgress } from "./progress-cookie.ts";

// Puzzle numbers: karla=1, heino=2, felix=5.

test("getProgressCookie() reads back the progress signProgress() signed", async () => {
  const progress = {
    progress: { karla: 4, heino: 6 },
    score: {
      karla: ["solve" as const, "perfect" as const],
      heino: ["solve" as const, "first" as const],
      felix: ["flash" as const],
    },
    levels: { karla: "hard" as const, heino: "easy" as const },
    bests: { karla: { easy: 3, hard: 4 }, heino: { easy: 6 } },
    rated: ["karla"],
  };
  const keys = {
    secret: "skub-dev-cookie-signing-key",
    manifest: [
      { slug: "karla", number: 1 },
      { slug: "heino", number: 2 },
      { slug: "felix", number: 5 },
    ],
  };
  const value = await signProgress(
    progress,
    "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39",
    keys,
  );

  const result = await getProgressCookie(
    new Request("https://skub.app/", {
      headers: { cookie: `progress=${value}` },
    }),
    "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39",
    keys,
  );

  assertEquals(result, progress);
});

test("getProgressCookie() ignores a cookie of the old per-puzzle version", async () => {
  // Written by version 2: one best and one score byte per puzzle.
  const req = new Request("https://skub.app/", {
    headers: {
      cookie:
        "progress=AiQwYjZmMGMxZS00ZDJhLTRmMGUtOWE1MS02ZjFkMmM3ZThhMzntxrsJgFAAwMCAP564tYVri4Ij2N01Sc3n1ljq6LFeb6p9fAcAAAAAAAAAAAAAAAAAAAAAAABAv5u6AQ.U1yEYFsBJ17fuw2Y0fTD9JWcEm9Z0X7fB5e6cwVn5Os",
    },
  });

  const result = await getProgressCookie(
    req,
    "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39",
    {
      secret: "skub-dev-cookie-signing-key",
      manifest: [{ slug: "karla", number: 1 }],
    },
  );

  assertEquals(result, null);
});
