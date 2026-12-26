import type { DeviceList } from "@/game/recommendation.ts";
import { DEVICE_LIST, PUZZLE_CACHE } from "@/lib/offline.ts";

/** The player's list as the worker stored it. Browser only. */
export async function readDeviceList(): Promise<DeviceList> {
  const cache = await caches.open(PUZZLE_CACHE);
  const response = await cache.match(DEVICE_LIST);
  return response!.json();
}
