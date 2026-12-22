// oxlint-disable skub/use-at-alias -- integrations/ is outside the @/ alias
import type { AstroIntegration } from "astro";
import { readdir, readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BRIDGE = "/__authoring/fs";
const VIRTUAL = "virtual:authoring-bridge";
const RESOLVED = `\0${VIRTUAL}`;
const CANDIDATE_FILE = /^[\w-]+\.md$/;

/**
 * Dev-only authoring tool: injects its pages and a Node-side bridge to the
 * files in deno/. Nothing here runs in `astro build`.
 */
export function authoring(): AstroIntegration {
  let origin = "";
  let candidatesDir = "";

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
        injectRoute({
          pattern: "/candidates",
          entrypoint: "./src/authoring/candidates.astro",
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
                // Loaded on the first page request, after the server listens
                load: (id) =>
                  id === RESOLVED
                    ? `export const bridgeOrigin = ${JSON.stringify(origin)};`
                    : undefined,
              },
            ],
          },
        });
      },
      "astro:server:setup": ({ server }) => {
        // The local address, not the request's host: that may be a proxy's
        server.httpServer?.once("listening", () => {
          const address = server.httpServer?.address();
          const port = typeof address === "object" && address?.port;
          origin =
            server.resolvedUrls?.local[0]?.replace(/\/$/, "") ??
            `http://localhost:${port}`;
        });

        server.middlewares.use(BRIDGE, (req, res) =>
          handle(req, res, candidatesDir),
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
  candidatesDir: string,
) {
  const path = (req.url ?? "/").split("?")[0];
  try {
    if (req.method !== "GET") return send(res, 405, "");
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
    const name = basename(path);
    if (path === `/candidates/${name}` && CANDIDATE_FILE.test(name)) {
      const text = await readFile(resolve(candidatesDir, name), "utf8");
      return send(res, 200, text, "text/markdown; charset=utf-8");
    }
    return send(res, 404, "");
  } catch (error) {
    const missing = (error as { code?: string }).code === "ENOENT";
    return send(res, missing ? 404 : 500, "");
  }
}
