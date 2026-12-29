import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { buildLinkHeader } from "@/lib/early-hints.ts";

test("a stylesheet is preloaded as style", () => {
  const result = buildLinkHeader([{ url: "/_astro/a.css", as: "style" }]);
  assertEquals(result, "</_astro/a.css>; rel=preload; as=style");
});

test("a font is preloaded with its type and crossorigin", () => {
  const result = buildLinkHeader([
    { url: "/_astro/f.woff2", as: "font", type: "font/woff2" },
  ]);
  assertEquals(
    result,
    "</_astro/f.woff2>; rel=preload; as=font; type=font/woff2; crossorigin",
  );
});

test("several assets are joined with commas, in order", () => {
  const result = buildLinkHeader([
    { url: "/a.css", as: "style" },
    { url: "/b.css", as: "style" },
  ]);
  assertEquals(
    result,
    "</a.css>; rel=preload; as=style, </b.css>; rel=preload; as=style",
  );
});
