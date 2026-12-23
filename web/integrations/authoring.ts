import type { AstroIntegration } from "astro";
import { randomUUID } from "node:crypto";
import {
  link,
  readdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ViteDevServer } from "vite";

const BRIDGE = "/__authoring/fs";
const VIRTUAL = "virtual:authoring-bridge";
const RESOLVED = `\0${VIRTUAL}`;
const CANDIDATE_FILE = /^[\w-]+\.md$/;
const PUZZLE_FILE = /^[\w-]+\.md$/;

/**
 * Dev-only authoring tool: injects its pages and a Node-side bridge to the
 * files in deno/. Nothing here runs in `astro build`.
 */
export function authoring(): AstroIntegration {
  let httpServer: ViteDevServer["httpServer"] = null;
  let candidatesDir = "";
  let puzzlesDir = "";

  return {
    name: "skub-authoring",
    hooks: {
      "astro:config:setup": ({
        command,
        config,
        injectRoute,
        updateConfig,
      }) => {
        if (command !== "dev") return;
        candidatesDir = resolve(
          fileURLToPath(config.root),
          "../deno/candidates",
        );
        puzzlesDir = resolve(
          fileURLToPath(config.root),
          "../deno/static/puzzles",
        );
        injectRoute({
          pattern: "/candidates",
          entrypoint: "./src/authoring/candidates.astro",
        });
        injectRoute({
          pattern: "/candidates/review",
          entrypoint: "./src/authoring/review.ts",
        });
        injectRoute({
          pattern: "/candidates/[slug]",
          entrypoint: "./src/authoring/candidate.astro",
        });
        injectRoute({
          pattern: "/candidates/[slug]/feedback",
          entrypoint: "./src/authoring/feedback.ts",
        });
        injectRoute({
          pattern: "/candidates/[slug]/promote",
          entrypoint: "./src/authoring/promote.ts",
        });
        injectRoute({
          pattern: "/candidates/[slug]/route-tags",
          entrypoint: "./src/authoring/route-tags.ts",
        });
        updateConfig({
          vite: {
            server: {
              watch: { ignored: ["**/deno/candidates/**", "**/*.tmp.*"] },
            },
            plugins: [
              {
                name: "skub-authoring-bridge-origin",
                resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
                // Loaded on the first page request; throws if the server isn't listening yet
                load: (id) =>
                  id === RESOLVED
                    ? `export const bridgeOrigin = ${JSON.stringify(localOrigin(httpServer))};`
                    : undefined,
              },
            ],
          },
        });
      },
      "astro:server:setup": ({ server }) => {
        httpServer = server.httpServer;

        server.middlewares.use(BRIDGE, (req, res) =>
          handle(req, res, { candidatesDir, puzzlesDir }),
        );
      },
    },
  };
}

function send(
  res: ServerResponse,
  status: number,
  body: string,
  type = "text/plain",
) {
  res.writeHead(status, { "content-type": type });
  res.end(body);
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  { candidatesDir, puzzlesDir }: { candidatesDir: string; puzzlesDir: string },
) {
  const path = (req.url ?? "/").split("?")[0];
  try {
    if (req.method !== "GET" && req.method !== "PUT") {
      return send(res, 405, "");
    }
    if (path === "/candidates") {
      const names = (await readdir(candidatesDir))
        .filter((name) => CANDIDATE_FILE.test(name))
        .toSorted();
      const files = await Promise.all(
        names.map(async (name) => ({
          name,
          text: await readFile(resolve(candidatesDir, name), "utf8"),
        })),
      );
      return send(res, 200, JSON.stringify(files), "application/json");
    }
    if (path === "/puzzles" && req.method === "GET") {
      const names = (await readdir(puzzlesDir))
        .filter((name) => PUZZLE_FILE.test(name))
        .toSorted();
      const files = await Promise.all(
        names.map(async (name) => ({
          name,
          text: await readFile(resolve(puzzlesDir, name), "utf8"),
        })),
      );
      return send(res, 200, JSON.stringify(files), "application/json");
    }
    const name = basename(path);
    if (req.method === "PUT" && path === "/puzzles/manifest.json") {
      await writeAtomically(resolve(puzzlesDir, name), await readBody(req));
      return send(res, 204, "");
    }
    if (
      req.method === "PUT" &&
      path === `/puzzles/${name}` &&
      PUZZLE_FILE.test(name)
    ) {
      // Exclusive: a hard link fails if the puzzle exists, and the file appears whole
      const tmp = resolve(puzzlesDir, `${name}.tmp.${randomUUID()}`);
      await writeFile(tmp, await readBody(req));
      try {
        await link(tmp, resolve(puzzlesDir, name));
      } catch (error) {
        if ((error as { code?: string }).code === "EEXIST")
          return send(res, 409, "");
        throw error;
      } finally {
        await unlink(tmp);
      }
      return send(res, 204, "");
    }
    if (path === `/candidates/${name}` && CANDIDATE_FILE.test(name)) {
      if (req.method === "PUT") {
        // Whole file, atomically
        await writeAtomically(
          resolve(candidatesDir, name),
          await readBody(req),
        );
        return send(res, 204, "");
      }
      const text = await readFile(resolve(candidatesDir, name), "utf8");
      return send(res, 200, text, "text/markdown; charset=utf-8");
    }
    return send(res, 404, "");
  } catch (error) {
    const missing = (error as { code?: string }).code === "ENOENT";
    return send(res, missing ? 404 : 500, "");
  }
}

// The watcher ignores `*.tmp.*`, so dev doesn't reload on the half-written file
async function writeAtomically(file: string, body: string) {
  const tmp = `${file}.tmp.${randomUUID()}`;
  await writeFile(tmp, body);
  await rename(tmp, file);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

// The dev server's own loopback address, never the request's host: that may be a proxy's
function localOrigin(server: ViteDevServer["httpServer"]): string {
  const address = server?.address();
  if (!address || typeof address === "string") {
    throw new Error("Authoring bridge: the dev server isn't listening yet");
  }
  const host =
    address.address === "::" || address.address === "0.0.0.0"
      ? "127.0.0.1"
      : address.family === "IPv6"
        ? `[${address.address}]`
        : address.address;
  return `http://${host}:${address.port}`;
}
