/** Where a submitted write ended up: its result page, or the device's queue. */
export type SubmitResult =
  | { kind: "landed"; href: string }
  /** `answered` settles when it is sent: whether the server took it. */
  | { kind: "queued"; answered: Promise<boolean> };

// Tunnels hang rather than fail: past this, a write counts as offline
const TIMEOUT = 5000;

/**
 * The one client helper for offline-capable writes: posts the action's form
 * data and follows the 303 to the page that shows the result. With `queue`, and
 * a service worker, the write is kept on the device until the server answers it. Throws when the
 * write is refused, or fails unqueued.
 */
export async function submitForm(
  action: string,
  form: FormData,
  { queue = false } = {},
): Promise<SubmitResult> {
  // Only under a worker: without one no page sends what waits. Loaded here to
  // keep it out of pages' initial JS
  const canQueue = queue && !!navigator.serviceWorker?.controller;
  const outbox = canQueue ? await import("@/lib/outbox.ts") : undefined;
  const entry = await outbox?.addToOutbox(action, form);

  let response: Response | undefined;
  if (outbox && entry) {
    const answers = await outbox.sendOutbox(AbortSignal.timeout(TIMEOUT));
    response = answers.get(entry.id);
    if (!response) {
      navigator.storage.persist?.();
      return { kind: "queued", answered: entry.answered };
    }
  } else {
    response = await fetch(action, { method: "POST", body: form });
  }

  if (!response.ok) throw new Error(`Write failed: ${response.status}`);
  return { kind: "landed", href: response.url };
}
