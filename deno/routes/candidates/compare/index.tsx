import { HttpError, page } from "fresh";

import { Header } from "#/components/header.tsx";
import { Main } from "#/components/main.tsx";
import { define } from "#/core.ts";
import {
  appendPick,
  readBatch,
  readPicks,
  readRef,
  routesFor,
} from "#/game/comparison-store.ts";
import {
  type Batch,
  batchProgress,
  type BoardRef,
  nextPairIndex,
  parseMargin,
  parseRef,
} from "#/game/comparison.ts";
import ComparePair, { type CompareSide } from "#/islands/compare-pair.tsx";
import { isDev } from "#/lib/env.ts";

type PageData =
  | {
    type: "pair";
    a: CompareSide;
    b: CompareSide;
    batch: string | null;
    index: number | null;
    /** Picked so far in the batch, and its size. */
    progress: { done: number; total: number } | null;
    /** Set after a direct-link pick, so the page says it landed. */
    picked: boolean;
  }
  | { type: "done"; batch: string; total: number };

const PATH = "/candidates/compare";

/**
 * Pairwise comparison: two boards, their routes drawn on, and a slider for how
 * much better one is. Picks append to `candidates/comparisons/picks.jsonl`.
 *
 * - `?a=<ref>&b=<ref>` — one pair, a direct link.
 * - `?batch=<id>` — a queued batch from `scripts/study/compare-batch.ts`,
 *   walked pair by pair; `&i=` resumes at an index.
 *
 * Dev-only, like the rest of `/candidates`.
 */
export const handler = define.handlers<PageData>({
  async GET(ctx) {
    if (!isDev) throw new HttpError(404, "Not found");

    const params = ctx.url.searchParams;
    const batchId = params.get("batch");

    if (batchId) {
      const batch = await readBatch(batchId);
      if (!batch) throw new HttpError(404, `No batch ${batchId}`);

      const picks = await readPicks();
      const from = Number(params.get("i") ?? 0);
      const index = nextPairIndex(
        batch,
        picks,
        Number.isInteger(from) && from >= 0 ? from : 0,
      );
      if (index == null) {
        return page({
          type: "done",
          batch: batch.id,
          total: batch.pairs.length,
        });
      }

      const { a, b } = batch.pairs[index];
      return page({
        type: "pair",
        a: await side(a, batch),
        b: await side(b, batch),
        batch: batch.id,
        index,
        progress: batchProgress(batch, picks),
        picked: false,
      });
    }

    const a = parseRef(params.get("a"));
    const b = parseRef(params.get("b"));
    if (!a || !b || a === b) {
      throw new HttpError(400, "Needs ?batch=<id>, or ?a=<ref>&b=<ref>");
    }

    return page({
      type: "pair",
      a: await side(a, null),
      b: await side(b, null),
      batch: null,
      index: null,
      progress: null,
      picked: params.has("picked"),
    });
  },

  async POST(ctx) {
    if (!isDev) throw new HttpError(404, "Not found");

    const form = await ctx.req.formData();
    const a = parseRef(form.get("a"));
    const b = parseRef(form.get("b"));
    if (!a || !b) throw new HttpError(400, "Missing a or b");

    const skip = form.has("skip");
    const margin = skip ? null : parseMargin(form.get("margin"));
    if (!skip && margin == null) throw new HttpError(400, "Bad margin");

    const batchId = form.get("batch")?.toString() || undefined;
    await appendPick({
      a,
      b,
      margin,
      ...(batchId && { batch: batchId }),
      at: new Date().toISOString(),
    });

    const next = new URL(PATH, ctx.url);
    if (batchId) {
      next.searchParams.set("batch", batchId);
      const index = Number(form.get("i"));
      if (Number.isInteger(index)) {
        next.searchParams.set("i", String(index + 1));
      }
    } else {
      next.searchParams.set("a", a);
      next.searchParams.set("b", b);
      next.searchParams.set("picked", "");
    }

    return new Response(null, {
      status: 303,
      headers: { Location: next.href },
    });
  },
});

async function side(ref: BoardRef, batch: Batch | null): Promise<CompareSide> {
  const puzzle = await readRef(ref);
  if (!puzzle) throw new HttpError(404, `No board ${ref}`);

  try {
    return { ref, puzzle, routes: routesFor(puzzle, ref, batch) };
  } catch (err) {
    throw new HttpError(
      500,
      `Could not solve ${ref} — ${
        err instanceof Error ? err.message : "solve failed"
      }`,
    );
  }
}

export default define.page<typeof handler>(function ComparePage(props) {
  const data = props.data;

  if (data.type === "done") {
    return (
      <Main>
        <Header back={{ href: "/candidates" }} />
        <h1 className="text-text-1">Batch {data.batch} done</h1>
        <p className="text-text-2">
          All {data.total} pairs picked. The next batch is made from these.
        </p>
      </Main>
    );
  }

  return (
    <main className="col-[2/3] row-span-3 lg:col-[1/-1] lg:row-span-full grid gap-fl-3 py-fl-2 w-full lg:max-w-5xl lg:mx-auto">
      <Header back={{ href: "/candidates" }} />

      <div className="flex items-baseline justify-between gap-fl-1 text-text-2">
        <h1 className="text-text-1">Compare</h1>
        {data.progress && (
          <span className="tabular-nums">
            {data.progress.done + 1}/{data.progress.total}
          </span>
        )}
        {data.picked && <span>Picked ✓</span>}
      </div>

      <ComparePair
        a={data.a}
        b={data.b}
        action={PATH}
        batch={data.batch}
        index={data.index}
      />

      <p className="text-0 text-text-2 max-lg:hidden">
        s swap · p play · n next solution · Enter commit
      </p>
    </main>
  );
});
