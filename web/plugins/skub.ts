// Oxlint twin of deno/plugins/lint-imports.ts, plus the game/ boundary rule.

import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

type Range = [number, number];
type Import = {
  type: "ImportDeclaration";
  importKind?: "type" | "value";
  source: { value: string };
  range: Range;
};
type Context = {
  filename: string;
  sourceCode: {
    text: string;
    getText(node: unknown): string;
    getAllComments(): { value: string }[];
  };
  report(d: {
    node: unknown;
    message: string;
    fix?: (fixer: Fixer) => unknown;
  }): void;
};
type Fixer = {
  replaceText(node: unknown, text: string): unknown;
  replaceTextRange(range: Range, text: string): unknown;
};

// Loose node shape for the test-style rules
// oxlint-disable-next-line typescript/no-explicit-any
type Node = { type: string; parent?: Node; [key: string]: any };

type ImportGroup = "third-party" | "project";

const isTopLevel = (node: Node) => node.parent?.type === "Program";

export default {
  meta: { name: "skub" },
  rules: {
    /**
     * Cross-folder project imports must use the #/ alias.
     * Same-folder relative imports (./board.ts) are allowed.
     */
    "use-hash-alias": {
      meta: { fixable: "code" as const },
      create(context: Context) {
        return {
          ImportDeclaration(node: Import) {
            const source = node.source.value;

            if (getImportGroup(source) === "third-party") return;
            if (source.startsWith("#/")) return;

            if (source.startsWith("./") && !source.slice(2).includes("/")) {
              return;
            }

            context.report({
              node: node.source,
              message: `Use '#/' alias instead of relative path: "${source}"`,
              fix(fixer) {
                const matcher = /((?:[.]{0,2}\/)+)(.*)/;
                const corrected = source.replace(matcher, '"#/$2"');

                return fixer.replaceText(node.source, corrected);
              },
            });
          },
        };
      },
    },

    /**
     * Two groups separated by exactly one blank line: third-party, then
     * project (#/ and ./), each sorted alphabetically, no blank lines inside.
     */
    "import-order": {
      meta: { fixable: "code" as const },
      create(context: Context) {
        return {
          Program(node: { body: { type: string }[] }) {
            const { sourceCode } = context;
            const body = node.body;

            const importIndices: number[] = [];
            for (let i = 0; i < body.length; i++) {
              if (body[i].type === "ImportDeclaration") importIndices.push(i);
            }

            // Gather consecutive import declarations into blocks
            const blocks: Import[][] = [];
            let current: Import[] = [];

            for (let i = 0; i < importIndices.length; i++) {
              if (i > 0 && importIndices[i] - importIndices[i - 1] > 1) {
                blocks.push(current);
                current = [];
              }

              current.push(body[importIndices[i]] as Import);
            }

            if (current.length > 0) blocks.push(current);

            for (const blockImports of blocks) {
              const { range, text: canonical } = rebuildImports(
                blockImports,
                (imp) => sourceCode.getText(imp),
              );

              if (sourceCode.text.slice(range[0], range[1]) === canonical) {
                continue;
              }

              context.report({
                node: blockImports[0],
                message: [
                  "Group imports by third party and project scope, separated by a newline and sorted.",
                  "",
                  "example:",
                  "```",
                  'import clsx from "clsx/lite";',
                  'import { defineConfig } from "astro/config";',
                  "",
                  'import { define } from "#/core.ts";',
                  'import { resolveMoves } from "#/game/board.ts";',
                  "```",
                ].join("\n"),
                fix(fixer) {
                  return fixer.replaceTextRange(range, canonical);
                },
              });
            }
          },
        };
      },
    },

    /**
     * Every module under src/game/ with runtime exports has a sibling
     * <name>_test.ts, so the coverage gate sees it.
     */
    "game-has-test": {
      create(context: Context) {
        const file = context.filename.replaceAll("\\", "/");
        if (!file.includes("/src/game/") || !/(?<!_test)\.ts$/.test(file)) {
          return {};
        }
        return {
          Program(node: { body: Node[] }) {
            if (runtimeExports(node.body).length === 0) return;
            const test = join(
              dirname(file),
              `${basename(file, ".ts")}_test.ts`,
            );
            if (existsSync(test)) return;
            context.report({
              node,
              message: `game/ module has no sibling ${basename(test)}.`,
            });
          },
        };
      },
    },

    /** File names under src/ are kebab-case; Astro's [slug] params are fine under pages/. */
    "kebab-filenames": {
      create(context: Context) {
        const info = srcFile(context.filename);
        if (!info) return {};
        return {
          Program(node: Node) {
            if (info.isPage && /^\[(\.\.\.)?[\w-]+\]$/.test(info.stem)) return;
            if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(info.stem)) return;
            context.report({
              node,
              message: `File names under src/ are kebab-case: "${info.stem}".`,
            });
          },
        };
      },
    },

    /**
     * A file with exactly one runtime export is named after it: PuzzleCard ->
     * puzzle-card, getDialog -> get-dialog, MAX_MOVES -> max-moves. Files with
     * 2+ runtime exports are utils and exempt. Not for tests, _e2e/ or pages/.
     */
    "export-matches-filename": {
      create(context: Context) {
        const info = srcFile(context.filename);
        if (!info || info.isPage || info.isTest || info.isE2e) return {};
        return {
          Program(node: { body: Node[] }) {
            const names = runtimeExports(node.body);
            if (names.length !== 1 || names[0] === "*") return;
            if (toKebab(names[0]) === info.stem) return;
            context.report({
              node,
              message: `Single export "${names[0]}" belongs in ${toKebab(names[0])}.ts(x), not "${info.stem}".`,
            });
          },
        };
      },
    },

    /**
     * Enabled by config for file types that hold one thing (src/**\/*.tsx):
     * exactly one runtime export, types don't count.
     */
    "single-export": {
      create(context: Context) {
        const info = srcFile(context.filename);
        if (!info || info.isTest || info.isE2e) return {};
        return {
          Program(node: { body: Node[] }) {
            const count = runtimeExports(node.body).length;
            if (count === 1) return;
            context.report({
              node,
              message: `${info.stem}: this file type has exactly one runtime export (found ${count}).`,
            });
          },
        };
      },
    },

    /**
     * Test files hold only imports and top-level test(...) calls: no describe,
     * consts or functions, so no shared fixtures or helpers.
     */
    "test-top-level": {
      create(context: Context) {
        return {
          Program(node: { body: Node[] }) {
            for (const statement of node.body) {
              if (statement.type === "ImportDeclaration") continue;
              if (isTestCall(statement.expression)) continue;
              context.report({
                node: statement,
                message:
                  "Test files hold only imports and top-level test(...) calls.",
              });
            }
          },
        };
      },
    },

    /**
     * No helpers inside a test body: no function declarations and no consts
     * bound to functions. Inline callbacks passed as arguments are fine.
     */
    "test-no-helpers": {
      create(context: Context) {
        return {
          FunctionDeclaration(node: Node) {
            if (isTopLevel(node)) return;
            context.report({
              node,
              message:
                "Inline the logic in the test instead of a helper function.",
            });
          },
          VariableDeclarator(node: Node) {
            const init = node.init;
            if (
              init?.type !== "ArrowFunctionExpression" &&
              init?.type !== "FunctionExpression"
            ) {
              return;
            }
            if (isTopLevel(node.parent!)) return;
            context.report({
              node,
              message:
                "Inline the logic in the test instead of a helper function.",
            });
          },
        };
      },
    },

    /**
     * Exactly one assert call per test (assert* or expect), as the last
     * statement of the body. The act may sit inside the assert.
     */
    "test-single-assert": {
      create(context: Context) {
        let current: { count: number } | null = null;
        const message =
          "A test has exactly one assert call, as its last statement.";
        return {
          CallExpression(node: Node) {
            if (isTestCall(node)) {
              current = { count: 0 };
            } else if (current && isAssertCall(node)) {
              current.count++;
            }
          },
          "CallExpression:exit"(node: Node) {
            if (!isTestCall(node) || !current) return;
            const { count } = current;
            current = null;

            const fn = node.arguments.at(-1);
            if (!fn || !/Function/.test(fn.type)) return;

            const last =
              fn.body.type === "BlockStatement"
                ? fn.body.body.at(-1)?.expression
                : fn.body;
            const expression =
              last?.type === "AwaitExpression" ? last.argument : last;

            if (count !== 1 || !isAssertCall(chainRoot(expression))) {
              context.report({ node, message });
            }
          },
        };
      },
    },

    /**
     * A unit test imports only bun:test, @std/assert and its own module
     * (foo_test.ts -> foo.ts). Type-only imports are free.
     */
    "test-unit-imports": {
      create(context: Context) {
        const own = context.filename
          .replaceAll("\\", "/")
          .split("/")
          .pop()!
          .replace(/_test\.tsx?$/, ".ts");
        return {
          ImportDeclaration(node: Import) {
            if (node.importKind === "type") return;
            const source = node.source.value;
            if (source === "bun:test" || source === "@std/assert") return;
            if (source.startsWith("@std/assert/")) return;
            if (
              source.split("/").pop() === own &&
              (source.startsWith("./") || source.startsWith("#/"))
            ) {
              return;
            }
            context.report({
              node: node.source,
              message: `A unit test imports only bun:test, @std/assert and ${own}: "${source}"`,
            });
          },
        };
      },
    },

    /**
     * No mocks. Unit tests: no mock/spyOn/jest/setSystemTime from bun:test.
     * E2E: no .route/.routeFromHAR/.routeWebSocket and nothing on .clock.
     * Exceptions need a disable comment with a reason (disable-needs-reason).
     */
    "no-mocks": {
      create(context: Context) {
        return {
          ImportDeclaration(node: Import & { specifiers: Node[] }) {
            if (node.source.value !== "bun:test") return;
            for (const specifier of node.specifiers) {
              const name = specifier.imported?.name;
              if (!BANNED_BUN_MOCKS.has(name)) continue;
              context.report({
                node: specifier,
                message: `Unit tests do not use ${name}: arrange real inputs.`,
              });
            }
          },
          CallExpression(node: Node) {
            const { callee } = node;
            if (callee.type !== "MemberExpression") return;
            if (!BANNED_ROUTES.has(callee.property.name)) return;
            context.report({
              node: callee.property,
              message: `E2E tests do not use ${callee.property.name}(): hit the real app.`,
            });
          },
          MemberExpression(node: Node) {
            if (node.property.name !== "clock" || node.computed) return;
            context.report({
              node: node.property,
              message: "E2E tests do not control the clock.",
            });
          },
        };
      },
    },

    /**
     * Every oxlint-disable comment carries a reason:
     * `// oxlint-disable-next-line <rule> -- <why>`.
     */
    "disable-needs-reason": {
      create(context: Context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              const match = comment.value.match(
                /^\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?\b([^]*)$/,
              );
              if (!match) continue;
              if (match[1].split("--").slice(1).join("--").trim() !== "") {
                continue;
              }
              context.report({
                node: comment,
                message: "A disable comment needs a reason: add `-- <why>`.",
              });
            }
          },
        };
      },
    },

    /**
     * No component tests: no *_test.tsx files, and no component-testing
     * libraries anywhere.
     */
    "no-component-tests": {
      create(context: Context) {
        return {
          Program(node: Node) {
            if (!context.filename.endsWith("_test.tsx")) return;
            context.report({
              node,
              message: "No component tests: test the page in e2e instead.",
            });
          },
          ImportDeclaration(node: Import) {
            const source = node.source.value;
            if (!COMPONENT_TEST_LIBS.some((lib) => lib.test(source))) return;
            context.report({
              node: node.source,
              message: `No component tests: "${source}" is not allowed.`,
            });
          },
        };
      },
    },

    /**
     * E2E locators are role or label based (decision 57): no CSS/test-id/text
     * locators. For everything in _e2e/ and e2e/, page objects included.
     */
    "e2e-role-locators": {
      create(context: Context) {
        return {
          CallExpression(node: Node) {
            const { callee } = node;
            if (callee.type !== "MemberExpression") return;
            const name = callee.property.name;
            if (!BANNED_LOCATORS.has(name)) return;
            context.report({
              node: callee.property,
              message: `Use getByRole or getByLabel, not ${name}().`,
            });
          },
        };
      },
    },

    /**
     * Page tests stay inside one page: at most one goto per test, and once an
     * expect appears only expect statements follow.
     */
    "e2e-page-structure": {
      create(context: Context) {
        let gotos: Node[] | null = null;
        return {
          CallExpression(node: Node) {
            if (isTestCall(node)) gotos = [];
            else if (gotos && node.callee.property?.name === "goto") {
              gotos.push(node);
            }
          },
          "CallExpression:exit"(node: Node) {
            if (!isTestCall(node) || !gotos) return;
            const seen = gotos;
            gotos = null;

            for (const extra of seen.slice(1)) {
              context.report({
                node: extra,
                message: "A page test has at most one goto.",
              });
            }

            const fn = node.arguments.at(-1);
            if (fn?.body?.type !== "BlockStatement") return;
            const statements: Node[] = fn.body.body;
            const first = statements.findIndex(isExpectStatement);
            for (const statement of statements.slice(first + 1)) {
              if (first === -1 || isExpectStatement(statement)) continue;
              context.report({
                node: statement,
                message: "Only expect statements may follow the first expect.",
              });
            }
          },
        };
      },
    },
  },
};

const BANNED_BUN_MOCKS = new Set(["mock", "spyOn", "jest", "setSystemTime"]);
const BANNED_ROUTES = new Set(["route", "routeFromHAR", "routeWebSocket"]);
const COMPONENT_TEST_LIBS = [
  /^@testing-library\//,
  /^preact\/test-utils$/,
  /^astro\/container$/,
  /^@playwright\/experimental-ct-/,
];

const BANNED_LOCATORS = new Set([
  "locator",
  "$",
  "$$",
  "getByTestId",
  "getByText",
  "getByPlaceholder",
  "getByAltText",
  "getByTitle",
]);

function isExpectStatement(statement: Node): boolean {
  const expression = statement.expression;
  const call =
    expression?.type === "AwaitExpression" ? expression.argument : expression;
  const root = chainRoot(call);
  return root?.type === "CallExpression" && root.callee.name === "expect";
}

function isTestCall(node: Node | undefined): boolean {
  return (
    node?.type === "CallExpression" &&
    node.callee.type === "Identifier" &&
    node.callee.name === "test"
  );
}

// expect(x).toBe(y) -> expect(x)
function chainRoot(node: Node | undefined): Node | undefined {
  let current = node;
  while (true) {
    if (
      current?.type === "CallExpression" &&
      current.callee.type === "MemberExpression"
    ) {
      current = current.callee.object;
    } else if (current?.type === "MemberExpression") {
      current = current.object;
    } else break;
  }
  return current;
}

function isAssertCall(node: Node | undefined): boolean {
  if (node?.type !== "CallExpression") return false;
  const { callee } = node;
  return (
    callee.type === "Identifier" &&
    (callee.name === "expect" || callee.name.startsWith("assert"))
  );
}

// Facts about a ts/tsx file under src/, or null for anything else
function srcFile(filename: string) {
  const file = filename.replaceAll("\\", "/");
  const marker = file.lastIndexOf("/src/");
  if (marker === -1 || !/\.tsx?$/.test(file) || file.endsWith(".d.ts")) {
    return null;
  }
  const rel = file.slice(marker + 5);
  return {
    isPage: rel.startsWith("pages/"),
    isTest: /_test\.tsx?$/.test(rel),
    isE2e: rel.includes("_e2e/"),
    stem: basename(rel)
      .replace(/\.tsx?$/, "")
      .replace(/_test$/, ""),
  };
}

// Names of runtime exports; "*" for ones whose name can't be read
function runtimeExports(body: Node[]): string[] {
  const names: string[] = [];
  for (const node of body) {
    if (node.type === "ExportAllDeclaration") {
      if (node.exportKind !== "type") names.push("*");
    } else if (node.type === "ExportDefaultDeclaration") {
      const declaration = node.declaration;
      const name =
        declaration.id?.name ??
        (declaration.type === "Identifier" ? declaration.name : "*");
      names.push(name);
    } else if (node.type === "ExportNamedDeclaration") {
      if (node.exportKind === "type") continue;
      const declaration = node.declaration;
      if (declaration) {
        if (/^TS(Interface|TypeAlias)Declaration$/.test(declaration.type)) {
          continue;
        }
        if (declaration.type === "VariableDeclaration") {
          for (const declarator of declaration.declarations) {
            names.push(declarator.id.name ?? "*");
          }
        } else names.push(declaration.id?.name ?? "*");
      }
      for (const specifier of node.specifiers ?? []) {
        if (specifier.exportKind === "type") continue;
        names.push(specifier.exported.name ?? specifier.exported.value);
      }
    }
  }
  return names;
}

// getDialog / PuzzleCard / MAX_MOVES -> get-dialog / puzzle-card / max-moves
function toKebab(name: string): string {
  return name
    .replace(/_/g, "-")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

function getImportGroup(specifier: string): ImportGroup {
  if (
    specifier.startsWith("#/") ||
    specifier.startsWith("./") ||
    specifier.startsWith("../") ||
    specifier.startsWith("/")
  ) {
    return "project";
  }
  return "third-party";
}

// Canonical text for a contiguous import block: third-party, blank line, project.
function rebuildImports(imports: Import[], getText: (node: Import) => string) {
  const range: Range = [
    imports[0].range[0],
    imports[imports.length - 1].range[1],
  ];

  const sortImports = (list: Import[]) =>
    list.toSorted((a, b) =>
      a.source.value.toLowerCase().localeCompare(b.source.value.toLowerCase()),
    );

  const thirdParty = sortImports(
    imports.filter((imp) => getImportGroup(imp.source.value) === "third-party"),
  );
  const project = sortImports(
    imports.filter((imp) => getImportGroup(imp.source.value) === "project"),
  );

  const text = [thirdParty, project]
    .filter((group) => group.length > 0)
    .map((group) => group.map(getText).join("\n"))
    .join("\n\n");

  return { range, text };
}
