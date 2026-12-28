import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";

import plugin from "./skub.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const ORDER_MESSAGE = /^Group imports by/;
const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
});
type Rule = Parameters<RuleTester["run"]>[1];
// The plugin types its context narrowly; Oxlint's Rule type is wider
const rules = plugin.rules as unknown as Record<
  keyof typeof plugin.rules,
  Rule
>;

// RuleTester refuses to run on Bun: this file runs under node (see the test script)
const lines = (...l: string[]) => l.join("\n");

tester.run("use-at-alias", rules["use-at-alias"], {
  valid: [
    {
      name: "allows @/ imports",
      code: `import type { Board } from "@/game/types.ts";`,
    },
    {
      name: "allows third-party imports",
      code: `import { useCallback } from "preact/hooks";`,
    },
    {
      name: "allows same-folder relative imports",
      code: `import { board } from "./board.ts";`,
      filename: "src/game/board_test.ts",
    },
  ],
  invalid: [
    {
      name: "reports subfolder relative import",
      code: `import type { Board } from "./game/types.ts";`,
      output: `import type { Board } from "@/lib/game/types.ts";`,
      filename: "/x/src/lib/a.ts",
      errors: [
        {
          message: `Use '@/' alias instead of relative path: "./game/types.ts"`,
        },
      ],
    },
    {
      name: "reports parent-relative import",
      code: `import type { Direction } from "../game/types.ts";`,
      output: `import type { Direction } from "@/game/types.ts";`,
      filename: "src/client/moves.ts",
      errors: [
        {
          message: `Use '@/' alias instead of relative path: "../game/types.ts"`,
        },
      ],
    },
    {
      name: "fixes from the file's real folder",
      code: `import { b } from "../lib/b.ts";`,
      output: `import { b } from "@/islands/lib/b.ts";`,
      filename: "/x/src/islands/deep/a.ts",
      errors: [{ message: /Use '@\/' alias/ }],
    },
    {
      name: "reports without a fix when the target is outside src/",
      code: `import { b } from "../../e2e/b.ts";`,
      output: null,
      filename: "/x/src/lib/a.ts",
      errors: [{ message: /Use '@\/' alias/ }],
    },
  ],
});

tester.run("import-order", rules["import-order"], {
  valid: [
    {
      name: "allows correctly grouped and sorted imports",
      code: lines(
        `import { useCallback } from "preact/hooks";`,
        ``,
        `import type { Board } from "@/game/types.ts";`,
      ),
    },
    {
      name: "allows only third-party imports",
      code: lines(
        `import { RefObject } from "preact";`,
        `import { useCallback } from "preact/hooks";`,
      ),
    },
    {
      name: "allows only project imports",
      code: lines(
        `import type { Board } from "@/game/board.ts";`,
        `import type { Puzzle } from "@/game/types.ts";`,
      ),
    },
  ],
  invalid: [
    {
      name: "reports missing blank line between groups",
      code: lines(
        `import { useCallback } from "preact/hooks";`,
        `import type { Board } from "@/game/types.ts";`,
      ),
      output: lines(
        `import { useCallback } from "preact/hooks";`,
        ``,
        `import type { Board } from "@/game/types.ts";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "reports two blank lines between groups",
      code: lines(
        `import { useCallback } from "preact/hooks";`,
        ``,
        ``,
        `import type { Board } from "@/game/types.ts";`,
      ),
      output: lines(
        `import { useCallback } from "preact/hooks";`,
        ``,
        `import type { Board } from "@/game/types.ts";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "reports blank line within a group",
      code: lines(
        `import { RefObject } from "preact";`,
        ``,
        `import { useCallback } from "preact/hooks";`,
      ),
      output: lines(
        `import { RefObject } from "preact";`,
        `import { useCallback } from "preact/hooks";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "reports project before third-party",
      code: lines(
        `import type { Board } from "@/game/types.ts";`,
        `import { useCallback } from "preact/hooks";`,
      ),
      output: lines(
        `import { useCallback } from "preact/hooks";`,
        ``,
        `import type { Board } from "@/game/types.ts";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "reports unsorted third-party imports",
      code: lines(
        `import { useCallback } from "preact/hooks";`,
        `import { RefObject } from "preact";`,
      ),
      output: lines(
        `import { RefObject } from "preact";`,
        `import { useCallback } from "preact/hooks";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "reports unsorted project imports",
      code: lines(
        `import type { Puzzle } from "@/game/types.ts";`,
        `import type { Board } from "@/game/board.ts";`,
      ),
      output: lines(
        `import type { Board } from "@/game/board.ts";`,
        `import type { Puzzle } from "@/game/types.ts";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "reports a block with a comment between imports without fixing it",
      code: lines(
        `import { useCallback } from "preact/hooks";`,
        `// oxlint-disable-next-line some-rule -- why`,
        `import { RefObject } from "preact";`,
      ),
      output: null,
      errors: [{ message: ORDER_MESSAGE }],
    },
    {
      name: "sorts around a side-effect import without moving it",
      code: lines(
        `import { useCallback } from "preact/hooks";`,
        `import { RefObject } from "preact";`,
        `import "./global.css";`,
        `import { b } from "preact/compat";`,
      ),
      output: lines(
        `import { RefObject } from "preact";`,
        `import { useCallback } from "preact/hooks";`,
        `import "./global.css";`,
        `import { b } from "preact/compat";`,
      ),
      errors: [{ message: ORDER_MESSAGE }],
    },
  ],
});

tester.run("test-top-level", rules["test-top-level"], {
  valid: [
    {
      name: "allows imports and test calls",
      code: lines(
        `import { test } from "bun:test";`,
        `test("a", () => {});`,
        `test("b", () => {});`,
      ),
    },
  ],
  invalid: [
    {
      name: "reports describe",
      code: `describe("a", () => {});`,
      errors: [{ message: /only imports and top-level test/ }],
    },
    {
      name: "reports a top-level const",
      code: `const board = { walls: [] };`,
      errors: [{ message: /only imports and top-level test/ }],
    },
    {
      name: "reports a top-level function",
      code: `function arrange() {}`,
      errors: [{ message: /only imports and top-level test/ }],
    },
  ],
});

tester.run("test-no-helpers", rules["test-no-helpers"], {
  valid: [
    {
      name: "allows an inline callback argument",
      code: `test("a", () => { assertEquals([1].map((n) => n + 1), [2]); });`,
    },
    {
      name: "allows a const bound to a plain value",
      code: `test("a", () => { const n = 1; assertEquals(n, 1); });`,
    },
  ],
  invalid: [
    {
      name: "reports a function declaration in a test",
      code: `test("a", () => { function arrange() {} });`,
      errors: [{ message: /helper function/ }],
    },
    {
      name: "reports a const arrow function in a test",
      code: `test("a", () => { const arrange = () => 1; });`,
      errors: [{ message: /helper function/ }],
    },
    {
      name: "reports a const function expression in a test",
      code: `test("a", () => { const arrange = function () {}; });`,
      errors: [{ message: /helper function/ }],
    },
  ],
});

tester.run("test-single-assert", rules["test-single-assert"], {
  valid: [
    {
      name: "allows one assert as the last statement",
      code: `test("a", () => { const n = 1; assertEquals(n, 1); });`,
    },
    {
      name: "allows the act inside the assert",
      code: `test("a", () => { assertEquals(move(), 1); });`,
    },
    {
      name: "allows an expression-bodied test",
      code: `test("a", () => assertEquals(1, 1));`,
    },
    {
      name: "allows an awaited assert",
      code: `test("a", async () => { await assertRejects(run); });`,
    },
    {
      name: "does not count asserts nested in a callback",
      code: `test("a", () => { assertThrows(() => { assertEquals(1, 1); }); });`,
    },
    {
      name: "allows expect",
      code: `test("a", () => { expect(1).toBe(1); });`,
    },
  ],
  invalid: [
    {
      name: "reports two asserts",
      code: `test("a", () => { assertEquals(1, 1); assertEquals(2, 2); });`,
      errors: [{ message: /exactly one assert/ }],
    },
    {
      name: "reports no assert",
      code: `test("a", () => { move(); });`,
      errors: [{ message: /exactly one assert/ }],
    },
    {
      name: "reports an assert that is not last",
      code: `test("a", () => { assertEquals(1, 1); move(); });`,
      errors: [{ message: /exactly one assert/ }],
    },
  ],
});

tester.run("test-unit-imports", rules["test-unit-imports"], {
  valid: [
    {
      name: "allows bun:test",
      code: `import { test } from "bun:test";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows @std/assert",
      code: `import { assertEquals } from "@std/assert";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows an @std/assert subpath",
      code: `import { assertEquals } from "@std/assert/equals";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows the own module by relative path",
      code: `import { board } from "./board.ts";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows the own module by alias",
      code: `import { board } from "@/game/board.ts";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows a type-only import from anything",
      code: `import type { Puzzle } from "@/game/types.ts";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows bun:sqlite in a src/db test",
      code: `import { Database } from "bun:sqlite";`,
      filename: "src/db/sql_test.ts",
    },
  ],
  invalid: [
    {
      name: "reports bun:sqlite outside src/db",
      code: `import { Database } from "bun:sqlite";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports only bun:test/ }],
    },
    {
      name: "reports a same-named module in another folder",
      code: `import { board } from "@/lib/board.ts";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports only bun:test/ }],
    },
    {
      name: "reports another project module",
      code: `import { solve } from "@/game/solver.ts";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports only bun:test/ }],
    },
    {
      name: "reports a third-party module",
      code: `import { z } from "zod";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports only bun:test/ }],
    },
  ],
});

tester.run(
  "test-unit-imports (module under test)",
  rules["test-unit-imports"],
  {
    valid: [],
    invalid: [
      {
        name: "reports a .tsx module under test",
        code: `import { Board } from "./board.tsx";`,
        filename: "src/game/board_test.ts",
        errors: [{ message: /imports only bun:test/ }],
      },
      {
        name: "reports an .astro module under test",
        code: `import Board from "./board.astro";`,
        filename: "src/game/board_test.ts",
        errors: [{ message: /imports only bun:test/ }],
      },
    ],
  },
);

tester.run("no-mocks", rules["no-mocks"], {
  valid: [
    {
      name: "allows route calls in a unit test",
      code: `await page.route("**/*", handler);`,
      filename: "/x/src/lib/a_test.ts",
    },
    {
      name: "ignores bun:test mock imports in an e2e file",
      code: `import { mock } from "bun:test";`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
    },
    {
      name: "allows test from bun:test",
      code: `import { test } from "bun:test";`,
      filename: "/x/src/lib/a_test.ts",
    },
    {
      name: "allows mock imported from elsewhere",
      code: `import { mock } from "./mock.ts";`,
      filename: "/x/src/lib/a_test.ts",
    },
    {
      name: "allows setOffline",
      code: `await context.setOffline(true);`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
    },
    {
      name: "allows getByRole",
      code: `page.getByRole("button");`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
    },
  ],
  invalid: [
    {
      name: "reports mock",
      code: `import { mock } from "bun:test";`,
      filename: "/x/src/lib/a_test.ts",
      errors: [{ message: /do not use mock/ }],
    },
    {
      name: "reports spyOn",
      code: `import { spyOn } from "bun:test";`,
      filename: "/x/src/lib/a_test.ts",
      errors: [{ message: /do not use spyOn/ }],
    },
    {
      name: "reports jest",
      code: `import { jest } from "bun:test";`,
      filename: "/x/src/lib/a_test.ts",
      errors: [{ message: /do not use jest/ }],
    },
    {
      name: "reports setSystemTime",
      code: `import { setSystemTime } from "bun:test";`,
      filename: "/x/src/lib/a_test.ts",
      errors: [{ message: /do not use setSystemTime/ }],
    },
    {
      name: "reports route",
      code: `await page.route("**/*", handler);`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
      errors: [{ message: /do not use route\(\)/ }],
    },
    {
      name: "reports routeFromHAR",
      code: `await page.routeFromHAR("a.har");`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
      errors: [{ message: /do not use routeFromHAR\(\)/ }],
    },
    {
      name: "reports routeWebSocket",
      code: `await page.routeWebSocket("**/ws", handler);`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
      errors: [{ message: /do not use routeWebSocket\(\)/ }],
    },
    {
      name: "reports a clock call",
      code: `await page.clock.install();`,
      filename: "/x/src/pages/p/_e2e/p_test.ts",
      errors: [{ message: /control the clock/ }],
    },
  ],
});

tester.run("disable-needs-reason", rules["disable-needs-reason"], {
  valid: [
    {
      name: "allows a disable with a reason",
      code: `// oxlint-disable-next-line skub/no-mocks -- fixed clock for the date label\nsetSystemTime(0);`,
    },
    {
      name: "allows a block disable with a reason",
      code: `/* oxlint-disable complexity -- generated table */\nexport {};`,
    },
    {
      name: "allows ordinary comments",
      code: `// disable the thing later\nexport {};`,
    },
  ],
  invalid: [
    {
      name: "reports a rule disable without a reason",
      code: `// oxlint-disable-next-line skub/no-mocks\nsetSystemTime(0);`,
      errors: [{ message: /needs a reason/ }],
    },
    {
      name: "reports a disable of another rule without a reason",
      code: `// oxlint-disable-next-line no-console\nconsole.log(1);`,
      errors: [{ message: /needs a reason/ }],
    },
    {
      name: "reports an empty reason",
      code: `// oxlint-disable-next-line skub/no-mocks --\nsetSystemTime(0);`,
      errors: [{ message: /needs a reason/ }],
    },
    {
      name: "reports a blanket disable without a reason",
      code: `// oxlint-disable-next-line\nsetSystemTime(0);`,
      errors: [{ message: /needs a reason/ }],
    },
    {
      name: "reports a block-comment disable without a reason",
      code: `/* oxlint-disable skub/no-mocks */\nsetSystemTime(0);`,
      errors: [{ message: /needs a reason/ }],
    },
    {
      name: "reports an eslint-style disable without a reason",
      code: `// eslint-disable-next-line complexity\nexport {};`,
      errors: [{ message: /needs a reason/ }],
    },
  ],
});

tester.run("no-component-tests", rules["no-component-tests"], {
  valid: [
    {
      name: "allows a .ts test file",
      code: `export {};`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows other imports",
      code: `import { test } from "@playwright/test";`,
    },
  ],
  invalid: [
    {
      name: "reports a _test.tsx file",
      code: `export {};`,
      filename: "src/components/card_test.tsx",
      errors: [{ message: /No component tests/ }],
    },
    {
      name: "reports @testing-library",
      code: `import { render } from "@testing-library/preact";`,
      errors: [{ message: /No component tests/ }],
    },
    {
      name: "reports preact/test-utils",
      code: `import { act } from "preact/test-utils";`,
      errors: [{ message: /No component tests/ }],
    },
    {
      name: "reports astro/container",
      code: `import { experimental_AstroContainer } from "astro/container";`,
      errors: [{ message: /No component tests/ }],
    },
    {
      name: "reports @playwright/experimental-ct-preact",
      code: `import { test } from "@playwright/experimental-ct-preact";`,
      errors: [{ message: /No component tests/ }],
    },
  ],
});

tester.run("game-has-test", rules["game-has-test"], {
  valid: [
    {
      name: "allows a module with a sibling test",
      code: `export const move = 1;`,
      filename: `${tmpdir()}/skub-plugin/src/game/board.ts`,
      before() {
        mkdirSync(`${tmpdir()}/skub-plugin/src/game`, { recursive: true });
        writeFileSync(`${tmpdir()}/skub-plugin/src/game/board_test.ts`, "");
      },
      after() {
        rmSync(`${tmpdir()}/skub-plugin`, { recursive: true, force: true });
      },
    },
    {
      name: "allows a types-only module without a test",
      code: `export type Board = { walls: number[] };\nexport interface Move {}`,
      filename: "/x/src/game/types.ts",
    },
    {
      name: "allows a module outside game/",
      code: `export const move = 1;`,
      filename: "/x/src/lib/board.ts",
    },
    {
      name: "allows a test file itself",
      code: `export const move = 1;`,
      filename: "/x/src/game/board_test.ts",
    },
  ],
  invalid: [
    {
      name: "reports a module with runtime exports and no sibling test",
      code: `export const move = 1;`,
      filename: "/x/src/game/board.ts",
      errors: [{ message: "game/ module has no sibling board_test.ts." }],
    },
  ],
});

tester.run("kebab-filenames", rules["kebab-filenames"], {
  valid: [
    {
      name: "allows an endpoint with a format extension",
      code: `export const a = 1;`,
      filename: "/x/src/pages/sitemap.xml.ts",
    },
    {
      name: "allows a param endpoint with a format extension",
      code: `export const a = 1;`,
      filename: "/x/src/pages/api/[id].json.ts",
    },
    {
      name: "allows a kebab-case .astro file",
      code: `export {};`,
      filename: "/x/src/components/nav-bar.astro",
    },
    {
      name: "allows a kebab-case file",
      code: `export const a = 1;`,
      filename: "/x/src/lib/get-dialog.ts",
    },
    {
      name: "allows an Astro param file name under pages",
      code: `export const a = 1;`,
      filename: "/x/src/pages/puzzles/[slug].ts",
    },
    {
      name: "allows a kebab-case unit test",
      code: `export const a = 1;`,
      filename: "/x/src/lib/get-dialog_test.ts",
    },
    {
      name: "ignores files outside src/",
      code: `export const a = 1;`,
      filename: "/x/scripts/Select.ts",
    },
  ],
  invalid: [
    {
      name: "reports a PascalCase .astro file name",
      code: `export {};`,
      filename: "/x/src/components/BadName.astro",
      errors: [{ message: /kebab-case/ }],
    },
    {
      name: "reports a camelCase endpoint name",
      code: `export const a = 1;`,
      filename: "/x/src/pages/siteMap.xml.ts",
      errors: [{ message: /kebab-case/ }],
    },
    {
      name: "reports a camelCase file name",
      code: `export const a = 1;`,
      filename: "/x/src/lib/getDialog.ts",
      errors: [{ message: /kebab-case/ }],
    },
    {
      name: "reports a snake_case file name",
      code: `export const a = 1;`,
      filename: "/x/src/lib/get_dialog.ts",
      errors: [{ message: /kebab-case/ }],
    },
    {
      name: "reports a non-param odd name under pages",
      code: `export const a = 1;`,
      filename: "/x/src/pages/Puzzles.ts",
      errors: [{ message: /kebab-case/ }],
    },
  ],
});

tester.run("export-matches-filename", rules["export-matches-filename"], {
  valid: [
    {
      name: "allows a PascalCase export in a kebab file",
      code: `export function PuzzleCard() {}`,
      filename: "/x/src/components/puzzle-card.tsx",
    },
    {
      name: "allows a camelCase export",
      code: `export const getDialog = 1;`,
      filename: "/x/src/lib/get-dialog.ts",
    },
    {
      name: "allows a SCREAMING_SNAKE export",
      code: `export const MAX_MOVES = 1;`,
      filename: "/x/src/lib/max-moves.ts",
    },
    {
      name: "allows a named default export",
      code: `export default function PuzzleCard() {}`,
      filename: "/x/src/components/puzzle-card.tsx",
    },
    {
      name: "allows a util file with two runtime exports",
      code: `export const a = 1;\nexport const b = 2;`,
      filename: "/x/src/lib/format.ts",
    },
    {
      name: "ignores type exports when counting",
      code: `export type Move = 1;\nexport const getDialog = 1;`,
      filename: "/x/src/lib/get-dialog.ts",
    },
    {
      name: "allows any single export name under pages",
      code: `export const a = 1;`,
      filename: "/x/src/pages/puzzles/index.ts",
    },
    {
      name: "allows a mismatched export in a unit test",
      code: `export const a = 1;`,
      filename: "/x/src/lib/get-dialog_test.ts",
    },
    {
      name: "allows a mismatched export in an _e2e page object",
      code: `export const a = 1;`,
      filename: "/x/src/pages/x/_e2e/x-page.ts",
    },
  ],
  invalid: [
    {
      name: "reports a single export that doesn't match the file",
      code: `export function PuzzleCard() {}`,
      filename: "/x/src/components/card.tsx",
      errors: [{ message: /belongs in puzzle-card/ }],
    },
    {
      name: "reports a SCREAMING_SNAKE export in the wrong file",
      code: `export const MAX_MOVES = 1;`,
      filename: "/x/src/lib/limits.ts",
      errors: [{ message: /belongs in max-moves/ }],
    },
  ],
});

tester.run("no-store-import", rules["no-store-import"], {
  valid: [
    {
      name: "allows a page",
      code: `import { puzzle } from "@/db/store.ts";`,
      filename: "/x/src/pages/puzzles/[slug].astro",
    },
    {
      name: "allows the middleware",
      code: `import { player } from "@/db/store.ts";`,
      filename: "/x/src/middleware.ts",
    },
    {
      name: "allows a type import in an island",
      code: `import type { puzzle } from "@/db/store.ts";`,
      filename: "/x/src/islands/puzzle-root.tsx",
    },
    {
      name: "allows other db modules in an island",
      code: `import { x } from "@/db/stars.ts";`,
      filename: "/x/src/islands/puzzle-root.tsx",
    },
  ],
  invalid: [
    {
      name: "reports an island importing the store",
      code: `import { puzzle } from "@/db/store.ts";`,
      filename: "/x/src/islands/puzzle-root.tsx",
      errors: [
        { message: /Only pages, the middleware and db\/ import the store/ },
      ],
    },
    {
      name: "reports a layout importing the store",
      code: `import { player } from "@/db/store.ts";`,
      filename: "/x/src/layouts/layout.tsx",
      errors: [{ message: /import the store/ }],
    },
  ],
});

tester.run("single-export", rules["single-export"], {
  valid: [
    {
      name: "allows one runtime export",
      code: `export function PuzzleCard() {}`,
      filename: "/x/src/components/puzzle-card.tsx",
    },
    {
      name: "allows a type export beside the component",
      code: `export type Props = {};\nexport function PuzzleCard() {}`,
      filename: "/x/src/components/puzzle-card.tsx",
    },
    {
      name: "allows two exports in a unit test",
      code: `export const a = 1;\nexport const b = 2;`,
      filename: "/x/src/components/puzzle-card_test.ts",
    },
    {
      name: "allows two exports in an _e2e page object",
      code: `export const a = 1;\nexport const b = 2;`,
      filename: "/x/src/pages/x/_e2e/x-page.tsx",
    },
  ],
  invalid: [
    {
      name: "reports two runtime exports",
      code: `export const a = 1;\nexport const b = 2;`,
      filename: "/x/src/islands/pair.tsx",
      errors: [{ message: /exactly one runtime export \(found 2\)/ }],
    },
    {
      name: "reports no runtime export",
      code: `export type Props = {};`,
      filename: "/x/src/components/props.tsx",
      errors: [{ message: /exactly one runtime export \(found 0\)/ }],
    },
  ],
});

tester.run("test-imports-own-module", rules["test-imports-own-module"], {
  valid: [
    {
      name: "allows a test importing its module by relative path",
      code: `import { board } from "./board.ts";`,
      filename: "src/game/board_test.ts",
    },
    {
      name: "allows a test importing its module by alias",
      code: `import { board } from "@/game/board.ts";`,
      filename: "src/game/board_test.ts",
    },
  ],
  invalid: [
    {
      name: "reports a test that never imports its module",
      code: `import { test } from "bun:test";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports its own module board\.ts/ }],
    },
    {
      name: "reports a type-only import of its module",
      code: `import type { Board } from "./board.ts";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports its own module/ }],
    },
    {
      name: "reports a same-named module in another folder",
      code: `import { board } from "@/lib/board.ts";`,
      filename: "src/game/board_test.ts",
      errors: [{ message: /imports its own module/ }],
    },
  ],
});

tester.run("no-import-meta-env", rules["no-import-meta-env"], {
  valid: [
    {
      name: "allows import.meta.url",
      code: `export const a = import.meta.url;`,
    },
  ],
  invalid: [
    {
      name: "reports import.meta.env",
      code: `export const a = import.meta.env.MODE;`,
      errors: [{ message: /free of env access/ }],
    },
  ],
});

tester.run("e2e-single-expect", rules["e2e-single-expect"], {
  valid: [
    {
      name: "allows one expect",
      code: `test("a", async () => { await expect(a).toBeVisible(); });`,
    },
    {
      name: "allows one expect.poll",
      code: `test("a", async () => { await expect.poll(f).toBe(1); });`,
    },
    {
      name: "allows one expect plus one toHaveURL",
      code: `test("a", async () => {
  await expect(a).toBeVisible();
  await expect(page).toHaveURL(/x/);
});`,
    },
  ],
  invalid: [
    {
      name: "reports a second expect",
      code: `test("a", async () => {
  await expect(a).toBeVisible();
  await expect(b).toBeVisible();
});`,
      errors: [{ message: /one expect/ }],
    },
    {
      name: "reports an expect.soft beside an expect",
      code: `test("a", async () => {
  await expect(a).toBeVisible();
  await expect.soft(b).toBeVisible();
});`,
      errors: [{ message: /one expect/ }],
    },
    {
      name: "reports two toHaveURL",
      code: `test("a", async () => {
  await expect(page).toHaveURL(/x/);
  await expect(page).toHaveURL(/y/);
});`,
      errors: [{ message: /one expect/ }],
    },
  ],
});

tester.run("e2e-no-negative-matchers", rules["e2e-no-negative-matchers"], {
  valid: [
    {
      name: "allows positive matchers",
      code: `await expect(a).toBeVisible();`,
    },
    {
      name: "allows a non-zero count",
      code: `await expect(a).toHaveCount(2);`,
    },
  ],
  invalid: [
    {
      name: "reports .not.",
      code: `await expect(a).not.toBeChecked();`,
      errors: [{ message: /absence/ }],
    },
    {
      name: "reports toBeHidden",
      code: `await expect(a).toBeHidden();`,
      errors: [{ message: /absence/ }],
    },
    {
      name: "reports toHaveCount(0)",
      code: `await expect(a).toHaveCount(0);`,
      errors: [{ message: /absence/ }],
    },
  ],
});
