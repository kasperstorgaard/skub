// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/** Prints each optimal route's dependency graph: `--only=torstein,camilla`. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseCandidate } from "../../src/game/candidates.ts";
import { decodeMoves, encodePosition } from "../../src/game/strings.ts";
import { CORPUS_ROOT, flag } from "../lib/solve-boards.ts";
import {
  chainDepth,
  dependencyGraph,
  levels,
  payoffs,
  payoffSpans,
} from "./dependency.ts";
import { notation } from "./print.ts";

const slugs = flag("--only=")?.split(",");
if (!slugs) throw new Error("Usage: depth.ts --only=slug,slug");

for (const slug of slugs) {
  const path = join(CORPUS_ROOT, "candidates", `${slug}.md`);
  const candidate = parseCandidate(readFileSync(path, "utf8"));
  const { board } = candidate;
  const routes = candidate.scoring?.solutions ?? [];

  // Moves are numbered from 1; a piece is named by the cell it started on.
  const name = (id: number) =>
    `${board.pieces[id].type === "puck" ? "puck" : "blocker"} ${encodePosition(board.pieces[id])}`;

  console.log(
    `\n=== ${slug}: ${candidate.minMoves} moves, ${routes.length} optimal route(s)`,
  );

  for (const [r, { moves }] of routes.entries()) {
    const graph = dependencyGraph(board, decodeMoves(moves));
    const level = levels(graph);
    const uses = payoffs(graph);
    const spans = payoffSpans(graph);
    const tags = candidate.solutionTags?.[moves]?.join(", ") || "untagged";

    console.log(`\nRoute ${r + 1} [${tags}]  ${moves}`);
    console.log(
      "   #  move      piece        level  payoff    span  enabled by",
    );

    for (const [i, node] of graph.nodes.entries()) {
      const enablers = graph.edges.flatMap((edge) =>
        edge.to === i && edge.type === "enables"
          ? [`${edge.from + 1} ${edge.reason}`]
          : [],
      );
      console.log(
        [
          String(i + 1).padStart(4),
          notation(node.pieceType, node.from, node.direction, node.to).padEnd(
            8,
          ),
          name(node.pieceId).padEnd(11),
          String(level[i]).padStart(5),
          (uses[i].map((b) => b + 1).join(",") || "-").padEnd(8),
          String(spans[i] ?? "-").padStart(4),
          enablers.join(", "),
        ].join("  "),
      );
    }

    const found = spans.filter((span) => span !== null);
    console.log(
      `  chain depth: ${chainDepth(graph)}, largest span: ${found.length ? Math.max(...found) : "-"}, spans: ${found.join(" ") || "none"}`,
    );

    const precedes = graph.edges
      .filter((edge) => edge.type === "precedes")
      .map((edge) => `${edge.from + 1} before ${edge.to + 1}`);
    console.log(`  must precede: ${precedes.join(", ") || "none"}`);
  }
}
