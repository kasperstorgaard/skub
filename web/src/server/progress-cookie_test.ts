import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { getProgressCookie, signProgress } from "./progress-cookie.ts";

// A `progress` cookie written by the Deno app (game/progress-cookie.ts) with its dev key.
// Puzzle numbers: karla=1, heino=2, laerke=3, felix=5, egon=8, benny=13.

test("getProgressCookie() reads the progress the Deno app wrote", async () => {
  const req = new Request("https://skub.app/", {
    headers: {
      cookie:
        "progress=AiQwYjZmMGMxZS00ZDJhLTRmMGUtOWE1MS02ZjFkMmM3ZThhMzntxrsJgFAAwMCAP564tYVri4Ij2N01Sc3n1ljq6LFeb6p9fAcAAAAAAAAAAAAAAAAAAAAAAABAv5u6AQ.U1yEYFsBJ17fuw2Y0fTD9JWcEm9Z0X7fB5e6cwVn5Os",
    },
  });

  assertEquals(
    await getProgressCookie(req, "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39", {
      secret: "skub-dev-cookie-signing-key",
      manifest: [
        { slug: "karla", number: 1 },
        { slug: "heino", number: 2 },
        { slug: "laerke", number: 3 },
        { slug: "felix", number: 5 },
        { slug: "egon", number: 8 },
        { slug: "benny", number: 13 },
      ],
    }),
    {
      progress: {
        karla: 4,
        heino: 7,
        laerke: 9,
        felix: 12,
        egon: 6,
        benny: 10,
        tutorial: 3,
      },
      score: {
        karla: ["solve", "perfect"],
        laerke: ["solve", "first"],
        egon: ["solve", "perfect", "first"],
        benny: ["solve", "flash"],
      },
      rated: ["karla", "egon"],
    },
  );
});

// Relies on Bun and Deno deflating alike; the read test guards the format.
test("signProgress() re-signs the Deno progress to the same cookie, byte for byte", async () => {
  assertEquals(
    await signProgress(
      {
        progress: {
          karla: 4,
          heino: 7,
          laerke: 9,
          felix: 12,
          egon: 6,
          benny: 10,
          tutorial: 3,
        },
        score: {
          karla: ["solve", "perfect"],
          laerke: ["solve", "first"],
          egon: ["solve", "perfect", "first"],
          benny: ["solve", "flash"],
        },
        rated: ["karla", "egon"],
      },
      "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39",
      {
        secret: "skub-dev-cookie-signing-key",
        manifest: [
          { slug: "karla", number: 1 },
          { slug: "heino", number: 2 },
          { slug: "laerke", number: 3 },
          { slug: "felix", number: 5 },
          { slug: "egon", number: 8 },
          { slug: "benny", number: 13 },
        ],
      },
    ),
    "AiQwYjZmMGMxZS00ZDJhLTRmMGUtOWE1MS02ZjFkMmM3ZThhMzntxrsJgFAAwMCAP564tYVri4Ij2N01Sc3n1ljq6LFeb6p9fAcAAAAAAAAAAAAAAAAAAAAAAABAv5u6AQ.U1yEYFsBJ17fuw2Y0fTD9JWcEm9Z0X7fB5e6cwVn5Os",
  );
});
