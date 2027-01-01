// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * Draft boards by hill climbing: random boards nudged towards 9 to 10 moves,
 * the rule list and mid-move blocks. Rough, from the 2027-01-01 session.
 *
 *   bun scripts/study/generate-drafts.ts <seed> <seconds>
 *
 * Writes the best 15 to `scoring/study/gen/<seed>.json`.
 */
import { mkdirSync, writeFileSync } from "node:fs";

import { flipBoard, validateBoard } from "../../src/game/board.ts";
import {
  computeTrails,
  emptyRegion,
  deception,
  scoreBoard,
} from "../../src/game/scoring.ts";
import { solveExhaustiveSync, solveSync } from "../../src/game/solver.ts";
import { encodeMoves } from "../../src/game/strings.ts";
import type { Board, Move, Position, Wall } from "../../src/game/types.ts";
import { ruleScore } from "./rule-score.ts";
import { stopEvents } from "./stop-events.ts";

const seed = Number(process.argv[2] ?? 1);
const seconds = Number(process.argv[3] ?? 60);
let s = (seed * 2654435761) >>> 0;
const rnd = () => (
  (s = (s + 0x6d2b79f5) | 0),
  ((t) => (
    (t = Math.imul(t ^ (t >>> 15), t | 1)),
    (t ^= t + Math.imul(t ^ (t >>> 7), t | 61)),
    ((t ^ (t >>> 14)) >>> 0) / 4294967296
  ))(s)
);
const int = (n: number) => Math.floor(rnd() * n);
const cell = (): Position => ({ x: int(8), y: int(8) });
const key = (p: Position) => p.y * 8 + p.x;

function occupied(b: Board) {
  return new Set(
    [
      ...b.pieces,
      ...b.holes,
      ...b.portals,
      ...(b.destination ? [b.destination] : []),
    ].map(key),
  );
}
function free(b: Board): Position {
  const used = occupied(b);
  for (;;) {
    const c = cell();
    if (!used.has(key(c))) return c;
  }
}
const wall = (): Wall => ({
  ...cell(),
  orientation: rnd() < 0.5 ? "horizontal" : "vertical",
});
const mirror = (w: Wall): Wall => ({
  x: 7 - w.x,
  y: w.y,
  orientation: w.orientation,
});
const wkey = (w: Wall) => `${w.x},${w.y},${w.orientation}`;
// Third argument "pretty": no holes, walls mirrored left to right.
const pretty = process.argv[4] === "pretty";
const EMPTY = { pieces: [], holes: [], portals: [] };
const AXIS = "horizontal" as const;
// The left half and its mirror image.
function symmetric(walls: Wall[]) {
  const left = walls.filter((w) =>
    w.orientation === "vertical" ? w.x >= 1 && w.x <= 4 : w.x <= 3,
  );
  return dedupe([...left, ...flipBoard({ ...EMPTY, walls: left }, AXIS).walls]);
}
const dedupe = (walls: Wall[]) => [
  ...new Map(walls.map((w) => [wkey(w), w])).values(),
];

function randomBoard(): Board {
  const b: Board = { walls: [], pieces: [], holes: [], portals: [] };
  b.destination = cell();
  b.pieces.push({ ...free(b), type: "puck" });
  const blockers = 3 + int(2);
  for (let i = 0; i < blockers; i++)
    b.pieces.push({ ...free(b), type: "blocker" });
  if (rnd() < 0.7) {
    b.portals.push(free(b));
    b.portals.push(free(b));
  }
  const holes = pretty || rnd() < 0.5 ? 0 : 1 + int(2);
  for (let i = 0; i < holes; i++) b.holes.push(free(b));
  const n = pretty ? 14 + int(10) : 6 + int(8);
  for (let i = 0; i < n; i++) {
    const w = wall();
    b.walls.push(w);
    if (rnd() < 0.5) b.walls.push(mirror(w));
  }
  b.walls = pretty ? symmetric(b.walls) : dedupe(b.walls);
  return b;
}

function mutate(src: Board): Board {
  const b: Board = structuredClone(src);
  const r = rnd();
  if (r < 0.3) {
    const i = int(b.pieces.length);
    b.pieces[i] = { ...free(b), type: b.pieces[i].type };
  } else if (r < 0.38) b.destination = free(b);
  else if (r < 0.48 && b.holes.length) b.holes[int(b.holes.length)] = free(b);
  else if (r < 0.58 && b.portals.length) b.portals[int(2)] = free(b);
  else if (r < 0.62) {
    if (b.portals.length) b.portals = [];
    else {
      b.portals.push(free(b));
      b.portals.push(free(b));
    }
  } else if (r < 0.66 && !pretty) {
    if (b.holes.length > 1 || (b.holes.length && rnd() < 0.5)) b.holes.pop();
    else if (b.holes.length < 2) b.holes.push(free(b));
  } else if (r < 0.8 && b.walls.length) b.walls[int(b.walls.length)] = wall();
  else if (r < 0.9 && b.walls.length < (pretty ? 24 : 22)) {
    const w = wall();
    b.walls.push(w);
    if (rnd() < 0.4) b.walls.push(mirror(w));
  } else if (b.walls.length > (pretty ? 12 : 6))
    b.walls.splice(int(b.walls.length), 1);
  b.walls = pretty ? symmetric(b.walls) : dedupe(b.walls);
  return b;
}

const contact = (stop: ReturnType<typeof stopEvents>[number]["stop"]) =>
  "pieceIds" in stop ? stop.pieceIds[0] : "pieceId" in stop ? stop.pieceId : -1;

// A blocker that moves twice and stops something in between.
function midBlocks(board: Board, moves: Move[]) {
  const ev = stopEvents(board, moves);
  let n = 0;
  board.pieces.forEach((p, id) => {
    if (p.type !== "blocker") return;
    const own = ev.flatMap((e, i) => (e.pieceId === id ? [i] : []));
    for (let a = 0; a + 1 < own.length; a++)
      if (ev.slice(own[a] + 1, own[a + 1]).some((e) => contact(e.stop) === id))
        n++;
  });
  return n;
}

function taste(board: Board, moves: Move[]) {
  const r = ruleScore(board, moves);
  const ev = stopEvents(board, moves);
  const blockers = board.pieces.filter((p) => p.type === "blocker").length;
  const moved = new Set(
    ev.filter((e) => e.pieceType === "blocker").map((e) => e.pieceId),
  ).size;
  const puck = ev.filter((e) => e.pieceType === "puck").length;
  const area = new Set(computeTrails(board, [moves])[0].map((c) => c.pos)).size;
  const mid = midBlocks(board, moves);
  const puckShare = puck / ev.length;
  return {
    rule: r.total,
    bounces: r.rules["bounce-off-puck"].hits,
    portal: r.rules.portal.hits,
    area,
    moved,
    blockers,
    mid,
    deception: deception(board, moves),
    puckShare,
    value:
      r.total * 2 +
      Math.min(mid, 2) * 2 +
      (moved === blockers ? 2 : 0) +
      Math.min(deception(board, moves), 6) * 0.3 +
      (puckShare >= 0.3 && puckShare <= 0.6 ? 1 : -1) +
      Math.min(area, 30) * 0.1,
  };
}

function cheap(board: Board) {
  try {
    validateBoard(board);
    const moves = solveSync(board, { maxDepth: 11, maxStates: 200_000 });
    const m = moves.length;
    return {
      m,
      f:
        10 * Math.min(m, 10) -
        (m > 10 ? 15 : 0) +
        (m >= 5 ? taste(board, moves).value : 0) -
        (pretty ? 8 * emptyRegion(board) : 0),
    };
  } catch {
    return null;
  }
}

function full(board: Board) {
  try {
    const result = solveExhaustiveSync(board, {
      maxDepth: 11,
      maxStates: 3_000_000,
    });
    const scored = scoreBoard(board, result);
    const routes = scored.perSolution.map((p) => ({
      moves: encodeMoves(p.moves),
      ...taste(board, p.moves),
    }));
    if (!routes.length || routes.length > 6) return null;
    const worst = Math.min(...routes.map((r) => r.value));
    const worstRule = Math.min(...routes.map((r) => r.rule));
    return {
      minMoves: scored.perSolution[0].moves.length,
      routes,
      worst,
      worstRule,
      final:
        worst + (routes.length >= 2 && routes.length <= 4 ? 2 : 0) + worstRule,
    };
  } catch {
    return null;
  }
}

const end = Date.now() + seconds * 1000;
const found: {
  final: number;
  board: Board;
  info: NonNullable<ReturnType<typeof full>>;
}[] = [];
const seen = new Set<string>();
let evals = 0,
  restarts = 0;
while (Date.now() < end) {
  let cur = randomBoard();
  let c = cheap(cur);
  evals++;
  if (!c) continue;
  restarts++;
  let stale = 0;
  while (stale < 400 && Date.now() < end) {
    const next = mutate(cur);
    const n = cheap(next);
    evals++;
    if (n && n.f >= c.f) {
      if (n.f > c.f) stale = 0;
      else stale++;
      cur = next;
      c = n;
      if (c.m >= 9 && c.m <= 10) {
        const k = JSON.stringify(cur);
        if (!seen.has(k)) {
          seen.add(k);
          const info = full(cur);
          if (
            info &&
            info.worstRule >= 6 &&
            (!pretty || emptyRegion(cur) <= 0.35)
          )
            found.push({ final: info.final, board: cur, info });
        }
      }
    } else stale++;
  }
}
found.sort((a, b) => b.final - a.final);
mkdirSync("scoring/study/gen", { recursive: true });
writeFileSync(
  `scoring/study/gen/${pretty ? "pretty-" : ""}${seed}.json`,
  JSON.stringify(found.slice(0, 15)),
);
console.log(
  `seed ${seed}: ${evals} evals, ${restarts} restarts, ${found.length} finalists, best ${found[0]?.final.toFixed(1)}`,
);
