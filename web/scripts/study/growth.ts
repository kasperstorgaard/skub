// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
/**
 * "Possibility growth": along one optimal solution, how much can still be done
 * that reaches the goal within twice the remaining optimal length.
 */
import {
  COLS,
  DIRECTIONS,
  getSlide,
  GONE,
  resolveMoves,
} from "../../src/game/board.ts";
import type { Board, Move, Position } from "../../src/game/types.ts";

export const at = ({ x, y }: Position) => y * COLS + x;

type Layout = Pick<Board, "walls" | "holes" | "portals">;

/**
 * The game's slide, fast: the path a lone piece takes from each cell (walls,
 * holes and portals never move), cut short by whatever stands on it.
 */
export function slider({ walls, holes, portals }: Layout) {
  const paths = Array.from({ length: GONE }, (_, cell) =>
    DIRECTIONS.map((direction) => {
      const from = { x: cell % COLS, y: Math.floor(cell / COLS) };
      const slide = getSlide(from, direction, {
        pieces: [{ ...from, type: "blocker" }],
        walls,
        holes,
        portals,
      })!;
      return {
        legs: slide.segments.map((leg) => leg.map(at)),
        target: at(slide.target),
        loops: slide.outcome === "looped",
      };
    }),
  );

  /** Where the piece on `cell` ends up, or -1 for no move or a portal loop. */
  return (cell: number, direction: number, occupied: Uint8Array) => {
    const { legs, target, loops } = paths[cell][direction];
    let end = cell;
    for (let l = 0; l < legs.length; l++) {
      // A later leg starts on the exit portal; occupied, the piece stays put.
      for (let i = l ? 0 : 1; i < legs[l].length; i++) {
        const next = legs[l][i];
        if (next !== cell && occupied[next]) return end === cell ? -1 : end;
        end = next;
      }
    }
    return loops || target === cell ? -1 : target;
  };
}

export type GrowthPosition = {
  k: number;
  /** Optimal moves left from here; the budget is twice this. */
  remaining: number;
  /** Move sequences reaching the goal in budget, never straight back. */
  walks: number;
  /** Distinct states that are reachable and can still make it in budget. */
  live: number;
  /** False when the state cap cut into this position's window. */
  exact: boolean;
};

/** The search's state: the puck's cell, then the blockers' cells sorted. */
export function slotsOf({ pieces }: Pick<Board, "pieces">, size: number) {
  const puck = pieces.find((piece) => piece.type === "puck");
  const rest = pieces.filter((piece) => piece.type === "blocker");
  const slots = new Uint8Array(size).fill(GONE);
  slots.set(
    rest.map(at).toSorted((a, b) => a - b),
    1,
  );
  slots[0] = puck ? at(puck) : GONE;
  return slots;
}

const grow = <T extends Uint8Array | Int32Array>(array: T, length: number) => {
  const next = new (array.constructor as new (n: number) => T)(length);
  next.set(array);
  return next;
};

/** Forward BFS from the start, edges in CSR form. */
function explore(board: Board, maxDepth: number, cap: number) {
  const slide = slider(board);
  const holes = new Set(board.holes.map(at));
  const puck = board.pieces.find((p) => p.type === "puck")!;
  const blockers = board.pieces.filter((p) => p.type === "blocker").map(at);
  const n = blockers.length + 1;
  const goal = at(board.destination!);

  let pool = new Uint8Array(1024 * n);
  let depth = new Uint8Array(1024);
  let offsets = new Int32Array(1025);
  let edges = new Int32Array(1024);
  const index = new Map<number, number>();
  const occupied = new Uint8Array(GONE + 1);
  const child = new Uint8Array(n);

  const keyOf = (state: Uint8Array) => {
    let key = 0;
    for (let i = 0; i < n; i++) key = key * 65 + state[i];
    return key;
  };

  pool.set([at(puck), ...blockers.toSorted((a, b) => a - b)]);
  index.set(keyOf(pool.subarray(0, n)), 0);
  let count = 1;
  let edgeCount = 0;
  let complete = maxDepth;
  let head = 0;

  search: for (; head < count; head++) {
    offsets[head] = edgeCount;
    const d = depth[head];
    const base = head * n;
    if (d >= maxDepth || pool[base] === goal || pool[base] === GONE) continue;

    occupied.fill(0);
    for (let i = 0; i < n; i++) occupied[pool[base + i]] = 1;
    const first = edgeCount;

    for (let piece = 0; piece < n; piece++) {
      const from = pool[base + piece];
      if (from === GONE) continue;

      for (let direction = 0; direction < 4; direction++) {
        const to = slide(from, direction, occupied);
        if (to < 0) continue;

        for (let i = 0; i < n; i++) child[i] = pool[base + i];
        // A dropped piece keeps its slot, as in the solver.
        child[piece] = holes.has(to) ? GONE : to;
        if (piece > 0) child.subarray(1).sort();

        const key = keyOf(child);
        let next = index.get(key);
        if (next === undefined) {
          if (count === cap) {
            complete = d;
            edgeCount = first;
            break search;
          }
          if (count === depth.length) {
            pool = grow(pool, count * 2 * n);
            depth = grow(depth, count * 2);
            offsets = grow(offsets, count * 2 + 1);
          }
          next = count++;
          pool.set(child, next * n);
          depth[next] = d + 1;
          index.set(key, next);
        }

        let seen = false;
        for (let e = first; e < edgeCount; e++) seen ||= edges[e] === next;
        if (seen) continue;
        if (edgeCount === edges.length) edges = grow(edges, edgeCount * 2);
        edges[edgeCount++] = next;
      }
    }
  }

  // Everything from `head` on has no edges.
  for (let i = head; i <= count; i++) offsets[i] = edgeCount;

  const isGoal = new Uint8Array(count);
  for (let i = 0; i < count; i++) isGoal[i] = Number(pool[i * n] === goal);

  return {
    count,
    edgeCount,
    offsets,
    edges,
    isGoal,
    complete,
    find: (slots: Uint8Array) => index.get(keyOf(slots)),
  };
}

type Graph = ReturnType<typeof explore>;

/** Moves to the goal from every state, by reverse BFS; 255 where none. */
function distances({ count, offsets, edges, isGoal }: Graph) {
  const starts = new Int32Array(count + 1);
  for (let e = 0; e < offsets[count]; e++) starts[edges[e] + 1]++;
  for (let i = 0; i < count; i++) starts[i + 1] += starts[i];
  const sources = new Int32Array(offsets[count]);
  const fill = starts.slice(0, count);
  for (let u = 0; u < count; u++) {
    for (let e = offsets[u]; e < offsets[u + 1]; e++) {
      sources[fill[edges[e]]++] = u;
    }
  }

  const distance = new Uint8Array(count).fill(255);
  const queue = new Int32Array(count);
  let tail = 0;
  for (let i = 0; i < count; i++) {
    if (!isGoal[i]) continue;
    distance[i] = 0;
    queue[tail++] = i;
  }
  for (let head = 0; head < tail; head++) {
    const v = queue[head];
    for (let i = starts[v]; i < starts[v + 1]; i++) {
      const u = sources[i];
      if (distance[u] !== 255) continue;
      distance[u] = distance[v] + 1;
      queue[tail++] = u;
    }
  }
  return distance;
}

/** States within `budget` of `start` that can still finish inside it. */
function liveStates(
  { count, offsets, edges }: Graph,
  distance: Uint8Array,
  start: number,
  budget: number,
) {
  const seen = new Uint8Array(count);
  let frontier = [start];
  seen[start] = 1;
  let live = 0;

  for (let d = 0; frontier.length; d++) {
    const next: number[] = [];
    for (const u of frontier) {
      if (d + distance[u] > budget) continue;
      live++;
      if (d === budget) continue;
      for (let e = offsets[u]; e < offsets[u + 1]; e++) {
        const v = edges[e];
        if (seen[v]) continue;
        seen[v] = 1;
        next.push(v);
      }
    }
    frontier = next;
  }
  return live;
}

/**
 * Walks to the goal within `t` moves that never step straight back, for every
 * requested (state, t). Counted per edge: what is left after arriving by it.
 */
function countWalks(
  graph: Graph,
  distance: Uint8Array,
  wanted: { start: number; budget: number }[],
) {
  const { count, offsets, edges, isGoal } = graph;
  const longest = Math.max(...wanted.map((w) => w.budget));

  // Only edges into states that can still finish carry any walks.
  const starts = new Int32Array(count + 1);
  const target = new Int32Array(graph.edgeCount);
  let kept = 0;
  for (let u = 0; u < count; u++) {
    starts[u] = kept;
    for (let e = offsets[u]; e < offsets[u + 1]; e++) {
      if (distance[edges[e]] < longest) target[kept++] = edges[e];
    }
  }
  starts[count] = kept;

  const back = new Int32Array(kept).fill(-1);
  for (let u = 0; u < count; u++) {
    for (let e = starts[u]; e < starts[u + 1]; e++) {
      const v = target[e];
      for (let f = starts[v]; f < starts[v + 1]; f++) {
        if (target[f] === u) back[e] = f;
      }
    }
  }

  let previous = new Float64Array(kept);
  let current = new Float64Array(kept);
  const total = new Float64Array(count);
  for (let e = 0; e < kept; e++) previous[e] = isGoal[target[e]];

  const results = wanted.map(() => 0);
  for (let t = 1; t <= longest; t++) {
    for (let u = 0; u < count; u++) {
      let sum = 0;
      for (let e = starts[u]; e < starts[u + 1]; e++) sum += previous[e];
      total[u] = sum;
    }
    for (let i = 0; i < wanted.length; i++) {
      if (wanted[i].budget === t) results[i] = total[wanted[i].start];
    }
    for (let e = 0; e < kept; e++) {
      const v = target[e];
      current[e] = isGoal[v]
        ? 1
        : total[v] - (back[e] < 0 ? 0 : previous[back[e]]);
    }
    [previous, current] = [current, previous];
  }
  return results;
}

export function measureGrowth(board: Board, solution: Move[], cap: number) {
  const length = solution.length;
  const graph = explore(board, 2 * length, cap);
  const distance = distances(graph);

  // A position the cap never reached has nothing to count.
  const wanted = solution.flatMap((_, k) => {
    const state = resolveMoves(board, solution.slice(0, k));
    const start = graph.find(slotsOf(state, board.pieces.length));
    return start === undefined ? [] : [{ k, start, budget: 2 * (length - k) }];
  });
  const walks = countWalks(graph, distance, wanted);

  const positions: GrowthPosition[] = wanted.map(({ k, start, budget }, i) => ({
    k,
    remaining: length - k,
    walks: walks[i],
    live: liveStates(graph, distance, start, budget),
    exact: k + budget <= graph.complete,
  }));

  return {
    positions,
    /** Should equal the solver's minMoves. */
    shortest: distance[0],
    /** Moves to the goal from a state; 255 when it can't, or wasn't reached. */
    distanceFrom: (slots: Uint8Array) => {
      // A board that lost a piece to a hole has fewer slots; GONE sorts last.
      const all = new Uint8Array(board.pieces.length).fill(GONE);
      all.set(slots);
      const found = graph.find(all);
      return found === undefined ? 255 : distance[found];
    },
    states: graph.count,
    edges: graph.edgeCount,
    capped: graph.complete < 2 * length,
    complete: graph.complete,
  };
}

type Measure = "walks" | "live";

/** The largest rise in log10 from one position to the next, exact ones only. */
export function largestRise(
  positions: Pick<GrowthPosition, "k" | Measure | "exact">[],
  measure: Measure,
) {
  let best: { rise: number; k: number } | null = null;
  for (let i = 0; i + 1 < positions.length; i++) {
    const [from, to] = [positions[i], positions[i + 1]];
    if (!from.exact || !to.exact) continue;
    const rise = Math.log10(to[measure]) - Math.log10(from[measure]);
    if (!best || rise > best.rise) best = { rise, k: from.k };
  }
  return best;
}

/** log10 per optimal move left: how wide the board is at this position. */
export const rate = (
  position: Pick<GrowthPosition, "remaining" | Measure>,
  measure: Measure,
) => Math.log10(position[measure]) / position.remaining;

/**
 * How well possibilities hold up along the solution. The last move is left out:
 * with 2 moves of budget it is near zero on any board.
 */
export function sustained(
  positions: Pick<GrowthPosition, "k" | "remaining" | Measure | "exact">[],
  measure: Measure,
) {
  const rates = positions
    .filter((p) => p.exact && p.remaining > 1)
    .map((p) => ({ k: p.k, rate: rate(p, measure) }));
  if (!rates.length) return null;

  const weakest = rates.reduce((a, b) => (b.rate < a.rate ? b : a));
  return {
    minRate: weakest.rate,
    minAt: weakest.k,
    meanRate: rates.reduce((sum, r) => sum + r.rate, 0) / rates.length,
    positions: rates.length,
  };
}
