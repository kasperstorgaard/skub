import { assertEquals, assertThrows } from "@std/assert";
import { test } from "bun:test";

import {
  assetFor,
  collectChunks,
  findBuiltIslands,
  findMissedIslands,
  findIslandImports,
  findStaticImports,
  parseClientManifest,
} from "./page-js.ts";

test("findIslandImports returns the import of a hydrated component", () => {
  const source = `---
import { PuzzleRoot } from "#/islands/puzzle-root.tsx";
---
<PuzzleRoot
  client:load
  href="x"
/>`;

  const result = findIslandImports(source);

  assertEquals(result, ["#/islands/puzzle-root.tsx"]);
});

test("findIslandImports skips components that are not hydrated", () => {
  const source = `---
import { Header } from "#/components/header.tsx";
---
<Header back="x" />`;

  const result = findIslandImports(source);

  assertEquals(result, []);
});

test("parseClientManifest maps a source module to its built asset", () => {
  const entry = `{"#/islands/puzzle-root.tsx":"_astro/puzzle-root.Bp.js","other":""}`;

  const result = parseClientManifest(entry).get("#/islands/puzzle-root.tsx");

  assertEquals(result, "_astro/puzzle-root.Bp.js");
});

test("findStaticImports follows from and bare imports", () => {
  const js = `import{a as e}from"./preact.X.js";import"./side.Y.js";`;

  const result = findStaticImports(js);

  assertEquals(result, ["preact.X.js", "side.Y.js"]);
});

test("findStaticImports ignores dynamic imports", () => {
  const js = `const s=()=>import("./solver.Z.js");`;

  const result = findStaticImports(js);

  assertEquals(result, []);
});

test("collectChunks walks static imports once each", () => {
  const files: Record<string, string> = {
    "_astro/a.js": `import"./b.js";import"./c.js";`,
    "_astro/b.js": `import"./c.js";`,
    "_astro/c.js": ``,
  };

  const result = collectChunks(["_astro/a.js"], (asset) => files[asset]);

  assertEquals(result, ["_astro/a.js", "_astro/b.js", "_astro/c.js"]);
});

test("collectChunks leaves out a lazily imported chunk", () => {
  const files: Record<string, string> = {
    "_astro/a.js": `const s=()=>import("./solver.js");`,
    "_astro/solver.js": ``,
  };

  const result = collectChunks(["_astro/a.js"], (asset) => files[asset]);

  assertEquals(result, ["_astro/a.js"]);
});

test("findIslandImports keeps the hydrated component beside an unhydrated one", () => {
  const source = `---
import { Header } from "#/components/header.tsx";
import { Root } from "#/islands/root.tsx";
---
<Header back="x" />
<Root client:load />`;

  const result = findIslandImports(source);

  assertEquals(result, ["#/islands/root.tsx"]);
});

test("findStaticImports keeps the static import beside a dynamic one", () => {
  const js = `import"./a.js";const s=()=>import("./solver.Z.js");`;

  const result = findStaticImports(js);

  assertEquals(result, ["a.js"]);
});

test("collectChunks keeps a static chunk beside a lazy one", () => {
  const files: Record<string, string> = {
    "_astro/a.js": `import"./b.js";const s=()=>import("./solver.js");`,
    "_astro/b.js": ``,
    "_astro/solver.js": ``,
  };

  const result = collectChunks(["_astro/a.js"], (asset) => files[asset]);

  assertEquals(result, ["_astro/a.js", "_astro/b.js"]);
});

test("assetFor throws when the manifest lacks the module", () => {
  const manifest = new Map<string, string>();

  assertThrows(
    () => assetFor(manifest, "#/islands/x.tsx"),
    Error,
    "No built asset",
  );
});

test("findBuiltIslands reads component paths the server bundle emits", () => {
  const bundle = `{ "client:component-path": "#/islands/a.tsx", "client:component-export": "A" }`;

  const result = findBuiltIslands(bundle);

  assertEquals(result, ["#/islands/a.tsx"]);
});

test("findMissedIslands lists a built island the source scan lacks", () => {
  const result = findMissedIslands(
    ["#/islands/a.tsx", "#/islands/b.tsx"],
    ["#/islands/a.tsx"],
  );

  assertEquals(result, ["#/islands/b.tsx"]);
});

test("findMissedIslands is empty when the scan found every built island", () => {
  const result = findMissedIslands(["#/islands/a.tsx"], ["#/islands/a.tsx"]);

  assertEquals(result, []);
});
