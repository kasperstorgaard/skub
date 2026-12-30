import { GlobeAmericas } from "@/components/icons/globe-americas.ts";
import { GlobeAsiaOceania } from "@/components/icons/globe-asia-oceania.ts";
import { GlobeEuropeAfrica } from "@/components/icons/globe-europe-africa.ts";
import { GlobeWorld } from "@/components/icons/globe-world.ts";
import type { Region } from "@/game/region.ts";

const REGIONS = {
  americas: { icon: GlobeAmericas, name: "the Americas" },
  europe_africa: { icon: GlobeEuropeAfrica, name: "Europe and Africa" },
  asia_oceania: { icon: GlobeAsiaOceania, name: "Asia and Oceania" },
} as const;

/** The pioneer mark's globe and label: a region's, or the world's without one. */
export function getPioneerMark(region?: Region) {
  if (!region) {
    return { icon: GlobeWorld, label: "Pathfinder: first to find this path" };
  }
  const { icon, name } = REGIONS[region];
  return {
    icon,
    label: `Pathfinder for ${name}: first here to find this path`,
  };
}
