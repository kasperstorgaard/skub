import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  encodeProfile,
  getProfileCookie,
  signProfile,
} from "./profile-cookie.ts";

// A `profile` cookie written by the Deno app (game/profile-cookie.ts) with its dev key.

test("getProfileCookie() reads the profile the Deno app wrote", async () => {
  const req = new Request("https://skub.app/", {
    headers: {
      cookie:
        "profile=eyJ2IjoxLCJpZCI6IjBiNmYwYzFlLTRkMmEtNGYwZS05YTUxLTZmMWQyYzdlOGEzOSIsInNlc3Npb25JZCI6IjVkM2M4YTUyLTdhMGUtNGI2Yy04ZjFlLTJiOWQ0YzZhMWUwNyIsInN5bmNlZEF0IjoxNzY0MDAwMDAwMDAwLCJza2lsbExldmVsIjoiaW50ZXJtZWRpYXRlIiwidGhlbWUiOiJkcmFjdWxhIiwibmFtZSI6IkFkYSDinKgiLCJlbWFpbCI6ImFkYUBleGFtcGxlLmNvbSJ9.YPWGWEWHa3xOT-_OmpWU5ryzdAB8_On4g9hB0x32Wu8",
    },
  });

  const result = await getProfileCookie(req, "skub-dev-cookie-signing-key");

  assertEquals(result, {
    id: "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39",
    sessionId: "5d3c8a52-7a0e-4b6c-8f1e-2b9d4c6a1e07",
    syncedAt: 1764000000000,
    skillLevel: "intermediate",
    theme: "dracula",
    name: "Ada ✨",
    email: "ada@example.com",
  });
});

test("signProfile() re-signs the Deno profile to the same cookie, byte for byte", async () => {
  const payload = encodeProfile({
    id: "0b6f0c1e-4d2a-4f0e-9a51-6f1d2c7e8a39",
    sessionId: "5d3c8a52-7a0e-4b6c-8f1e-2b9d4c6a1e07",
    syncedAt: 1764000000000,
    skillLevel: "intermediate",
    theme: "dracula",
    name: "Ada ✨",
    email: "ada@example.com",
  });

  const result = await signProfile(payload, "skub-dev-cookie-signing-key");

  assertEquals(
    result,
    "eyJ2IjoxLCJpZCI6IjBiNmYwYzFlLTRkMmEtNGYwZS05YTUxLTZmMWQyYzdlOGEzOSIsInNlc3Npb25JZCI6IjVkM2M4YTUyLTdhMGUtNGI2Yy04ZjFlLTJiOWQ0YzZhMWUwNyIsInN5bmNlZEF0IjoxNzY0MDAwMDAwMDAwLCJza2lsbExldmVsIjoiaW50ZXJtZWRpYXRlIiwidGhlbWUiOiJkcmFjdWxhIiwibmFtZSI6IkFkYSDinKgiLCJlbWFpbCI6ImFkYUBleGFtcGxlLmNvbSJ9.YPWGWEWHa3xOT-_OmpWU5ryzdAB8_On4g9hB0x32Wu8",
  );
});
