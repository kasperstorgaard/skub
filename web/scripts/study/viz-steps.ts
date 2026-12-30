// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * A measure at each step of a board's first optimal solution, drawn as one
 * waveform track per board into `scoring/study/{steps,solutions*,moves-that-matter}.{svg,png}`.
 *
 *   bun run scripts/study/viz-steps.ts [--metric=moves|solutions|matter]
 *     [--budget=remaining|total|compare]  (solutions only)
 *     [--rows="label=ref,ref;label=ref"] [--refs=ref,ref]
 */
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { decodeMoves } from "../../src/game/strings.ts";
import type { Move } from "../../src/game/types.ts";
import { flag } from "../lib/solve-boards.ts";
import { positionsAlong } from "./along-route-run.ts";
import { measureSteps } from "./openings.ts";
import { loadPool, type PoolBoard, solvePool, STUDY_DIR } from "./pool.ts";
import { type Budget, cachedCounts } from "./solution-counts.ts";

const DEFAULT_ROWS = [
  "one route=p:heino,p:magne,p:manfred,c:candidate-12",
  "late decisions=p:pelle,p:dylan,p:brian,c:onni",
  "others=p:olav,p:mathilde,c:candidate-20-m,c:else-m,p:asbjorn",
].join(";");

const refs = flag("--refs=");
const rows = flag("--rows=") ?? (refs ? undefined : DEFAULT_ROWS);

const groups = [
  ...(rows?.split(";") ?? []).map((row) => {
    const [label, list] = row.split("=");
    return { label, refs: list.split(",") };
  }),
  ...(refs ? [{ label: "", refs: refs.split(",") }] : []),
];

const INK = "#191919";
const MUTED = "#666666";
const LIGHT = "#84b9f3";
const DARK = "#1757ac";

/** One bar: nested `layers`, outermost first, in the metric's scale units. */
type Step = { layers: number[]; bound: boolean; note: string };

type Metric = {
  file: string;
  title: string;
  subtitle: string;
  /** One per layer, with its colour; `spacing` between legend entries. */
  legend: string[];
  colors: string[];
  spacing: number;
  /** Pixels per scale unit, and the scale key. */
  unit: number;
  key: { units: number; label: string; width: number };
  /** Side by side tracks; a lone one needs no label. */
  panels: {
    label: string;
    measure: (board: PoolBoard, solutions: Move[][]) => Step[];
  }[];
};

const moves = (board: PoolBoard, solutions: Move[][]): Step[] =>
  measureSteps(board.puzzle.board, solutions)[0].map((s) => ({
    layers: [s.choices, s.good],
    bound: false,
    note: `${s.good}/${s.choices}`,
  }));

const counts =
  (budget: Budget) =>
  (board: PoolBoard, solutions: Move[][]): Step[] =>
    cachedCounts(board.puzzle.board, solutions[0], budget).map((c) => ({
      layers: [Math.log10(c.irreducible), Math.log10(c.direct)],
      bound: c.lowerBound,
      note: `${c.direct}/${c.irreducible}${c.lowerBound ? "*" : ""}`,
    }));

const matter = (board: PoolBoard, solutions: Move[][]): Step[] =>
  positionsAlong(board.puzzle.board, solutions[0]).map((p) => {
    const bound = p.lowerBound || p.shortGraph;
    return {
      layers: p.matter.toReversed(),
      bound,
      note: `${p.matter.join(" ")}${bound ? "*" : ""} |`,
    };
  });

const BUDGETS = {
  remaining: {
    suffix: "",
    subtitle: "Within twice the moves left",
    panels: [{ label: "", measure: counts("remaining") }],
  },
  total: {
    suffix: "-total",
    subtitle: "Whole solution within twice the optimal",
    panels: [{ label: "", measure: counts("total") }],
  },
  compare: {
    suffix: "-compare",
    subtitle: "Two budgets",
    panels: [
      { label: "remaining: 2 × moves left", measure: counts("remaining") },
      { label: "total: 2 × all moves", measure: counts("total") },
    ],
  },
};

function pickMetric(name: string, budget: string): Metric {
  if (name === "moves") {
    return {
      file: "steps",
      title: "Moves at each step",
      subtitle: "First optimal solution, step 1 on the left",
      legend: ["legal moves", "good (stays optimal)"],
      colors: [LIGHT, DARK],
      spacing: 108,
      unit: 2,
      key: { units: 10, label: "10 moves", width: 66 },
      panels: [{ label: "", measure: moves }],
    };
  }
  if (name === "matter") {
    return {
      file: "moves-that-matter",
      title: "Moves that matter at each step",
      subtitle:
        "Distinct first moves, by moves over optimal. Start position on the left",
      legend: ["+3", "+2", "+1", "+0"],
      colors: ["#cde2fa", LIGHT, "#3d7fd0", "#0d3568"],
      spacing: 52,
      unit: 4,
      key: { units: 5, label: "5 moves", width: 60 },
      panels: [{ label: "", measure: matter }],
    };
  }
  if (name !== "solutions") throw new Error(`Unknown metric: ${name}`);
  if (!(budget in BUDGETS)) throw new Error(`Unknown budget: ${budget}`);

  const { suffix, subtitle, panels } = BUDGETS[budget as keyof typeof BUDGETS];
  return {
    file: `solutions${suffix}`,
    title: "Solutions from each step",
    subtitle: `${subtitle}, log scale, step 1 on the left`,
    legend: ["irreducible", "direct (no detours)"],
    colors: [LIGHT, DARK],
    spacing: 108,
    unit: 16,
    key: { units: 1, label: "×10 solutions", width: 96 },
    panels,
  };
}

const metric = pickMetric(
  flag("--metric=") ?? "moves",
  flag("--budget=") ?? "remaining",
);

const pool = loadPool();
const boards = groups
  .flatMap((group) => group.refs)
  .map((ref) => {
    const board = pool.find((b) => b.ref === ref);
    if (!board) throw new Error(`Not in the study pool: ${ref}`);
    return board;
  });
const solved = await solvePool(boards);

function measure(board: PoolBoard) {
  const entry = solved.get(board.ref);
  if (!entry) throw new Error(`No solve for ${board.ref}`);
  const solutions = entry.optimal.map(decodeMoves);
  return {
    ref: board.ref,
    minMoves: entry.minMoves,
    capped: entry.optimalCapped,
    panels: metric.panels.map((panel) => panel.measure(board, solutions)),
  };
}

const tracks = new Map(boards.map((board) => [board.ref, measure(board)]));
const all = [...tracks.values()];

const BAR = 10;
const PITCH = 14;
const LEFT = 204;
const PAD = 24;
// Wide enough for a column label.
const GUTTER = 48;
const SECTION = 40;

const trackHeight = Math.max(
  28,
  Math.max(...all.flatMap((t) => t.panels.flat().map((s) => s.layers[0]))) *
    metric.unit +
    14,
);
const longest = Math.max(...all.map((t) => t.panels[0].length));
const panelWidth = longest * PITCH + GUTTER;
const width = Math.max(
  520,
  LEFT + metric.panels.length * panelWidth - GUTTER + PAD,
);

const text = (x: number, y: number, body: string, attrs = "") =>
  `<text x="${x}" y="${y}" fill="${INK}" ${attrs}>${body.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</text>`;
const small = `font-size="12" style="fill:${MUTED}"`;

/** At least a thin line, so that zero on a log scale still shows. */
const barHeight = (value: number) => Math.max(2, value * metric.unit);

/** A bar mirrored around `middle`. */
const bar = (x: number, middle: number, value: number, color: string) => {
  const h = barHeight(value);
  return `<rect x="${x}" y="${middle - h / 2}" width="${BAR}" height="${h}" rx="${Math.min(3, h / 2)}" fill="${color}"/>`;
};

/** An open dot: this bar is a lower bound. */
const boundMark = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="2.25" fill="none" stroke="${MUTED}"/>`;

const parts: string[] = [];

parts.push(text(PAD, 32, metric.title, `font-size="16" font-weight="600"`));
parts.push(text(PAD, 52, metric.subtitle, small));

// Legend and scale key.
const keyY = 72;
for (const [i, label] of metric.legend.entries()) {
  const x = PAD + i * metric.spacing;
  const color = metric.colors[i];
  parts.push(
    `<rect x="${x}" y="${keyY}" width="10" height="10" rx="2" fill="${color}"/>`,
  );
  parts.push(text(x + 16, keyY + 9, label, small));
}
const scaleX = width - PAD - metric.key.width;
const scaleHeight = metric.key.units * metric.unit;
parts.push(
  `<path d="M${scaleX + 6} ${keyY + 5 - scaleHeight / 2}h-6v${scaleHeight}h6" fill="none" stroke="${MUTED}"/>`,
);
parts.push(text(scaleX + 12, keyY + 9, metric.key.label, small));

let y = keyY + 24;
if (metric.panels.length > 1) {
  y += 20;
  for (const [p, panel] of metric.panels.entries()) {
    parts.push(
      text(LEFT + p * panelWidth, y + 8, panel.label, `font-size="12"`),
    );
  }
  y += 8;
}
for (const group of groups) {
  if (group.label) {
    parts.push(
      text(PAD, y + 24, group.label, `font-size="13" font-weight="600"`),
    );
    parts.push(`<path d="M${PAD} ${y + 32}H${width - PAD}" stroke="#e7e7e7"/>`);
    y += SECTION;
  } else y += 12;

  for (const ref of group.refs) {
    const track = tracks.get(ref as PoolBoard["ref"])!;
    const middle = y + trackHeight / 2;
    parts.push(
      text(
        PAD,
        middle + 4,
        track.ref + (track.capped ? " *" : ""),
        `font-size="12"`,
      ),
    );
    parts.push(
      text(
        LEFT - 16,
        middle + 4,
        `${track.minMoves} moves`,
        `${small} text-anchor="end"`,
      ),
    );
    for (const [p, steps] of track.panels.entries()) {
      for (const [i, step] of steps.entries()) {
        const x = LEFT + p * panelWidth + i * PITCH;
        parts.push(
          ...step.layers.map((value, l) =>
            bar(x, middle, value, metric.colors[l]),
          ),
        );
        if (step.bound) {
          const top = middle - barHeight(step.layers[0]) / 2;
          parts.push(boundMark(x + BAR / 2, top - 5));
        }
      }
    }
    y += trackHeight;
  }
}

if (all.some((t) => t.panels.flat().some((step) => step.bound))) {
  y += 20;
  parts.push(boundMark(PAD + 3, y - 4));
  const note = "lower bound: the search may have missed solutions";
  parts.push(text(PAD + 12, y, note, small));
}
if (all.some((t) => t.capped)) {
  y += 20;
  parts.push(text(PAD, y, "* optimal solution list capped", small));
}
const height = Math.ceil(y + PAD);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, sans-serif">
<rect width="100%" height="100%" fill="#ffffff"/>
${parts.join("\n")}
</svg>
`;

const svgPath = join(STUDY_DIR, `${metric.file}.svg`);
const pngPath = join(STUDY_DIR, `${metric.file}.png`);
writeFileSync(svgPath, svg);

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: 2,
});
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: pngPath });
await browser.close();

for (const [p, panel] of metric.panels.entries()) {
  if (panel.label) console.log(panel.label);
  for (const t of all) {
    const notes = t.panels[p].map((s) => s.note).join(" ");
    console.log(`${t.ref.padEnd(20)} ${notes}`);
  }
}
console.log(`\n${svgPath}\n${pngPath}`);
