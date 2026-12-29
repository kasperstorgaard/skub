import type { Level } from "@/game/levels.ts";

/** The picker's post: the `level` to play. */
export function parseLevelPick(form: FormData): Level {
  return form.get("level")?.toString() as Level;
}
