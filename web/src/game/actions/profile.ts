/** What a profile form post carries; each form on the page sends its own. */
export type ProfileAction = {
  name?: string;
  theme?: string;
  hardMode?: boolean;
};

const NAME_MAX_LENGTH = 30;

/**
 * The `name` (trimmed, cut to 30), `theme` and `hard_mode` (`on` or `off`)
 * fields; an empty one is absent.
 */
export function parseProfile(form: FormData): ProfileAction {
  const name = form.get("name")?.toString().trim().slice(0, NAME_MAX_LENGTH);
  const theme = form.get("theme")?.toString();
  const hardMode = form.get("hard_mode")?.toString();
  return {
    ...(name && { name }),
    ...(theme && { theme }),
    ...(hardMode && { hardMode: hardMode === "on" }),
  };
}
