import { assertEquals } from "@std/assert";
import { test } from "bun:test";

import { countIslandRoots, findAstroImports } from "./island-roots.ts";

test("countIslandRoots: counts each hydrated island", () => {
  const result = countIslandRoots(`
<A client:load />
<B
  client:visible
/>`);

  assertEquals(result, 2);
});

test("countIslandRoots: a component without a directive is server-only", () => {
  const result = countIslandRoots(`<Board board={board} />`);

  assertEquals(result, 0);
});

test("countIslandRoots: a prop that merely contains the word is not a directive", () => {
  const result = countIslandRoots(`<A data-client:load="x" />`);

  assertEquals(result, 0);
});

test("findAstroImports: lists the .astro imports, not the tsx ones", () => {
  const result = findAstroImports(`
import Layout from "#/layouts/layout.astro";
import { Board } from "#/components/board.tsx";`);

  assertEquals(result, ["#/layouts/layout.astro"]);
});
