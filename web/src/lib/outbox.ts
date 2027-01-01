// Writes waiting for the server, kept on the device. Browser only.
import { get, update } from "idb-keyval";

type Entry = { id: string; action: string; fields: Record<string, string> };

const KEY = "outbox";
const LOCK = "skub-outbox";
// Tells open pages what the server answered, whichever tab sent it
const CHANNEL = "skub-outbox-answers";

// Pages from before `url` read only `ok`, so both stay
type Answer = { id: string; ok: boolean; url?: string };

/** What the offline dialog says of the waiting solves. */
export function getSendingText(count: number): string {
  const solves = count === 1 ? "1 solve" : `${count} solves`;
  return `${solves} will be sent when you're back online.`;
}

/** Where the server's answer to the entry landed; false when it was refused. */
function waitForAnswer(id: string) {
  const channel = new BroadcastChannel(CHANNEL);
  return new Promise<string | false>((resolve) => {
    channel.addEventListener("message", ({ data }: MessageEvent<Answer>) => {
      if (data.id !== id) return;
      channel.close();
      // A sender from before `url` names none: the page's own address stands
      resolve(data.ok && (data.url ?? location.href));
    });
  });
}

// From its own channel object: one doesn't hear itself, but the page's others do
function announce(answer: Answer) {
  const channel = new BroadcastChannel(CHANNEL);
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a BroadcastChannel has none
  channel.postMessage(answer);
  channel.close();
}

/** What the logout dialog says of the waiting solves. */
export function getWaitingText(count: number): string {
  return count === 1
    ? "1 solve is waiting on this device. Logging out deletes it."
    : `${count} solves are waiting on this device. Logging out deletes them.`;
}

export async function readOutbox(): Promise<Entry[]> {
  return (await get<Entry[]>(KEY)) ?? [];
}

/** Queues a form post; null when the device can't store. */
export async function addToOutbox(action: string, form: FormData) {
  const id = crypto.randomUUID();
  const fields = Object.fromEntries(form) as Record<string, string>;
  // Listening before the write, so no answer can be missed
  const answered = waitForAnswer(id);
  try {
    await update<Entry[]>(KEY, (entries = []) => [
      ...entries,
      { id, action, fields },
    ]);
    return { id, answered };
  } catch {
    return null;
  }
}

/**
 * Sends the waiting writes, oldest first, one tab at a time, until one gets no
 * answer (network error or abort). Returns the answers by entry id, 5xx and 429 aside.
 */
export async function sendOutbox(signal: AbortSignal) {
  const answers = new Map<string, Response>();
  try {
    await navigator.locks.request(LOCK, { signal }, async () => {
      for (const { id, action, fields } of await readOutbox()) {
        const body = new FormData();
        for (const [name, value] of Object.entries(fields)) {
          body.set(name, value);
        }
        /* oxlint-disable no-await-in-loop -- in order: each answer rewrites the progress cookie */
        const response = await fetch(action, { method: "POST", body, signal });
        // Stays queued, without holding up the ones behind it
        if (response.status >= 500 || response.status === 429) continue;
        // A 2xx is done, and any other 4xx would only be refused again
        await update<Entry[]>(KEY, (entries = []) =>
          entries.filter((entry) => entry.id !== id),
        );
        /* oxlint-enable no-await-in-loop */
        answers.set(id, response);
        announce({ id, ok: response.ok, url: response.url });
      }
    });
  } catch {
    // What is left stays queued
  }
  return answers;
}

/** Logs out, then deletes what waits, with nothing sent in between. False when logout didn't go through. */
export async function logOutDroppingOutbox(): Promise<boolean> {
  const signal = AbortSignal.timeout(5000);
  try {
    return await navigator.locks.request(LOCK, { signal }, async () => {
      // Its redirect means it went through, whether or not the next page loads
      const { type } = await fetch("/auth/logout", {
        method: "POST",
        redirect: "manual",
        signal,
      });
      const isLoggedOut = type === "opaqueredirect";
      if (isLoggedOut) await update<Entry[]>(KEY, () => []);
      return isLoggedOut;
    });
  } catch {
    return false;
  }
}
