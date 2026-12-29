import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

/** The island has hydrated: lift the inert `InertUntilHydrated` set. */
export function useLiftInert(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    if (ref.current) ref.current.inert = false;
  }, []);
}
