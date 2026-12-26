// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Legal and good moves at each step of a board's first optimal solution, drawn
 * as one waveform track per board into `scoring/study/steps.{svg,png}`.
 *
 *   bun run scripts/study/viz-steps.ts [--rows="label=ref,ref;label=ref"] [--refs=ref,ref]
 */
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { decodeMoves } from "../../src/game/strings.ts";
import { flag } from "../lib/solve-boards.ts";
import { measureSteps } from "./openings.ts";
import { loadPool, type PoolBoard, solvePool, STUDY_DIR } from "./pool.ts";

const DEFAULT_ROWS = [
  "one route=p:heino,p:magne,p:manfred,c:candidate-12",
  "late decisions=p:pelle,p:dylan,p:brian,c:onni",
  "others=p:olav,p:mathilde,c:candidate-20-m,c:else-m",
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
    steps: measureSteps(board.puzzle.board, solutions)[0],
  };
}

const tracks = new Map(boards.map((board) => [board.ref, measure(board)]));
const all = [...tracks.values()];

const INK = "#191919";
const MUTED = "#666666";
const LEGAL = "#84b9f3";
const GOOD = "#1757ac";

const UNIT = 2;
const BAR = 10;
const PITCH = 14;
const LEFT = 204;
const PAD = 24;
const SECTION = 40;

const trackHeight = Math.max(
  28,
  Math.max(...all.flatMap((t) => t.steps.map((s) => s.choices))) * UNIT + 8,
);
const longest = Math.max(...all.map((t) => t.steps.length));
const width = Math.max(520, LEFT + longest * PITCH + PAD);

const text = (x: number, y: number, body: string, attrs = "") =>
  `<text x="${x}" y="${y}" fill="${INK}" ${attrs}>${body.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</text>`;
const small = `font-size="12" style="fill:${MUTED}"`;

/** A bar mirrored around `middle`. */
const bar = (x: number, middle: number, moves: number, color: string) =>
  moves === 0
    ? ""
    : `<rect x="${x}" y="${middle - (moves * UNIT) / 2}" width="${BAR}" height="${moves * UNIT}" rx="${Math.min(3, (moves * UNIT) / 2)}" fill="${color}"/>`;

const parts: string[] = [];

parts.push(
  text(PAD, 32, "Moves at each step", `font-size="16" font-weight="600"`),
);
parts.push(text(PAD, 52, "First optimal solution, step 1 on the left", small));

// Legend and scale key.
const keyY = 72;
for (const [i, [color, label]] of [
  [LEGAL, "legal moves"],
  [GOOD, "good (stays optimal)"],
].entries()) {
  const x = PAD + i * 108;
  parts.push(
    `<rect x="${x}" y="${keyY}" width="10" height="10" rx="2" fill="${color}"/>`,
  );
  parts.push(text(x + 16, keyY + 9, label, small));
}
const scaleX = width - PAD - 66;
const scaleTop = keyY + 5 - 5 * UNIT;
parts.push(
  `<path d="M${scaleX + 6} ${scaleTop}h-6v${10 * UNIT}h6" fill="none" stroke="${MUTED}"/>`,
);
parts.push(text(scaleX + 12, keyY + 9, "10 moves", small));

let y = keyY + 24;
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
    for (const [i, step] of track.steps.entries()) {
      const x = LEFT + i * PITCH;
      parts.push(
        bar(x, middle, step.choices, LEGAL),
        bar(x, middle, step.good, GOOD),
      );
    }
    y += trackHeight;
  }
}

if (all.some((t) => t.capped)) {
  y += 20;
  parts.push(
    text(
      PAD,
      y,
      "* solution list capped, good moves may be undercounted",
      small,
    ),
  );
}
const height = y + PAD;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, sans-serif">
<rect width="100%" height="100%" fill="#ffffff"/>
${parts.filter(Boolean).join("\n")}
</svg>
`;

const svgPath = join(STUDY_DIR, "steps.svg");
const pngPath = join(STUDY_DIR, "steps.png");
writeFileSync(svgPath, svg);

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: 2,
});
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.screenshot({ path: pngPath });
await browser.close();

for (const t of all) {
  const counts = t.steps.map((s) => `${s.good}/${s.choices}`).join(" ");
  console.log(`${t.ref.padEnd(20)} ${counts}`);
}
console.log(`\n${svgPath}\n${pngPath}`);
