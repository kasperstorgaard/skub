/** Where the import's requests go, and what opens it. */
export type Target = { origin: URL; secret: string };

export type Job = { label: string; body: object };

const AT_ONCE = 4;

/** Runs `work` on every item, a few at a time. */
export async function eachAtOnce<T>(
  items: T[],
  work: (item: T) => Promise<void>,
) {
  const queue = [...items];

  async function drain() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      // oxlint-disable-next-line no-await-in-loop -- each worker takes one at a time
      await work(item);
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, drain));
}

/** A few at a time; a failed one is named, the rest go on, and the exit is 1. */
export async function sendAll<T>(
  target: Target,
  { path, jobs }: { path: string; jobs: Job[] },
): Promise<{ label: string; result: T }[]> {
  const url = new URL(path, target.origin);
  const results: { label: string; result: T }[] = [];

  await eachAtOnce(jobs, async ({ label, body }) => {
    try {
      const result = await post<T>(url, target.secret, body);
      results.push({ label, result });
    } catch (error) {
      process.exitCode = 1;
      console.error(`Failed: ${label}: ${(error as Error).message}`);
    }
  });
  return results;
}

async function post<T>(url: URL, secret: string, body: object): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-import-secret": secret,
    },
    body: JSON.stringify(body),
    // The secret goes only where `--to` points.
    redirect: "error",
  });
  // The status only: a response body could name players.
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

/** `items` in runs of `size`, each with its place for a label. */
export function toChunks<T>(items: T[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => {
    const chunk = items.slice(i * size, (i + 1) * size);
    return { chunk, range: `${i * size + 1}-${i * size + chunk.length}` };
  });
}
