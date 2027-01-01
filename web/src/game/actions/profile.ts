import { parsePlayerName } from "@/game/player-name.ts";

/** What a profile form post carries; each form on the page sends its own. */
export type ProfileAction = {
  name?: string;
  theme?: string;
};

/** The `name` (sanitized) and `theme` fields; an empty one is absent. */
export function parseProfile(form: FormData): ProfileAction {
  const name = parsePlayerName(form.get("name")?.toString() ?? "");
  const theme = form.get("theme")?.toString();
  return {
    ...(name && { name }),
    ...(theme && { theme }),
  };
}
