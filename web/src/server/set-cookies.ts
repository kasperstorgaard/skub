function nameOf(setCookie: string): string {
  return setCookie.slice(0, setCookie.indexOf("=")).trim();
}

/** `ours` minus any cookie `theirs` already sets or clears: the handler's word is final. */
export function withoutOverridden(
  ours: readonly string[],
  theirs: readonly string[],
): string[] {
  const taken = new Set(theirs.map(nameOf));
  return ours.filter((cookie) => !taken.has(nameOf(cookie)));
}
