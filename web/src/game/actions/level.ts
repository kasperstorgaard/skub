import type { Level } from "@/game/levels.ts";

/** The picker's post: the level to play, and whether to stay on hard. */
export type LevelPick = {
  level: Level;
  hardMode: boolean;
};

/** The `level` and `hard_mode` fields; the box only counts with Hard picked. */
export function parseLevelPick(form: FormData): LevelPick {
  const level = form.get("level")?.toString() as Level;
  return { level, hardMode: level === "hard" && form.has("hard_mode") };
}
