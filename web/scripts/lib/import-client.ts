/** Where the import's requests go, and what opens it. */
export type Target = { origin: URL; secret: string };

export type Job = { label: string; body: object };

const AT_ONCE = 4;

/** A few at a time; a failed one is named, the rest go on, and the exit is 1. */
export async function sendAll<T>(
  target: Target,
  { path, jobs }: { path: string; jobs: Job[] },
): Promise<{ label: string; result: T }[]> {
  const url = new URL(path, target.origin);
  const queue = [...jobs];
  const results: { label: string; result: T }[] = [];

  async function work() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { label, body } = job;
      try {
        // oxlint-disable-next-line no-await-in-loop -- each worker sends one at a time
        const result = await post<T>(url, target.secret, body);
        results.push({ label, result });
      } catch (error) {
        process.exitCode = 1;
        console.error(`Failed: ${label}: ${(error as Error).message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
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
