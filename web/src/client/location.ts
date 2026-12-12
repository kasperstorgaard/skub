import type { Signal } from "@preact/signals";
import { useEffect } from "preact/hooks";

/** Moves play in place: the URL changes, the page and its history entry stay. */
export function replaceLocation(href: Signal<string>, next: string) {
  history.replaceState(history.state, "", next);
  href.value = location.href;
}

/** Keeps `href` in step with the address bar when it changes from outside. */
export function useLocation(href: Signal<string>) {
  useEffect(() => {
    const sync = () => {
      href.value = location.href;
    };

    addEventListener("popstate", sync);
    return () => removeEventListener("popstate", sync);
  }, [href]);
}
