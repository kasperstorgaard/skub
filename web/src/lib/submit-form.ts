/** Where a submitted write ended up. */
export type SubmitResult = { kind: "landed"; href: string };

/**
 * The one client helper for offline-capable writes: posts the action's form
 * data and follows the 303 to the page that shows the result. The outbox joins
 * here, so callers see a `SubmitResult` either way. Throws when the write fails.
 */
export async function submitForm(
  action: string,
  form: FormData,
): Promise<SubmitResult> {
  const response = await fetch(action, { method: "POST", body: form });
  if (!response.ok) throw new Error(`Write failed: ${response.status}`);

  return { kind: "landed", href: response.url };
}
