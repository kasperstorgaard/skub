import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import {
  signBytes,
  signValue,
  verifyBytes,
  verifyValue,
} from "./signed-cookie.ts";

const SECRET = "test-secret";
const PAYLOAD = JSON.stringify({ id: "a1", theme: "dracula", name: "Ada ✨" });

test("verifyValue() returns the payload a signed value carries", async () => {
  const value = await signValue(PAYLOAD, SECRET);

  assertEquals(await verifyValue(value, SECRET), PAYLOAD);
});

test("verifyValue() rejects a payload edited to raise the skill level", async () => {
  const [, tag] = (await signValue(PAYLOAD, SECRET)).split(".");
  const forged = new TextEncoder()
    .encode(JSON.stringify({ id: "a1", skillLevel: "expert" }))
    .toBase64({ alphabet: "base64url", omitPadding: true });
  const tampered = `${forged}.${tag}`;

  assertEquals(await verifyValue(tampered, SECRET), null);
});

test("verifyValue() rejects a value with one flipped tag character", async () => {
  const [body, tag] = (await signValue(PAYLOAD, SECRET)).split(".");
  const flipped = tag[5] === "A" ? "B" : "A";
  const tampered = `${body}.${tag.slice(0, 5)}${flipped}${tag.slice(6)}`;

  assertEquals(await verifyValue(tampered, SECRET), null);
});

test("verifyValue() rejects a value signed with another secret", async () => {
  const value = await signValue(PAYLOAD, "another-secret");

  assertEquals(await verifyValue(value, SECRET), null);
});

test("verifyValue() rejects malformed values instead of throwing", async () => {
  const results = await Promise.all(
    ["", "no-dot", "a.b.c", "!!!.???", "."].map((value) =>
      verifyValue(value, SECRET),
    ),
  );

  assertEquals(results, [null, null, null, null, null]);
});

test("verifyBytes() returns the binary payload a signed value carries", async () => {
  const payload = new Uint8Array([1, 0, 0x80, 0xff, 7]);
  const value = await signBytes(payload, SECRET);

  assertEquals(await verifyBytes(value, SECRET), payload);
});
