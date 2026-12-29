import type { HintedAsset } from "@/lib/early-hints.ts";
import globalStylesheet from "@/styles.css?url";
import fontUrl from "@/styles/fonts/outfit-variable.woff2?url";

// One stylesheet per theme; only the player's is linked.
const themeUrls = import.meta.glob<string>("../styles/themes/*.css", {
  query: "?url",
  import: "default",
  eager: true,
});

// Linked by the layout itself, so the file hinted is the file used.
export { globalStylesheet };

export function themeStylesheet(theme: string): string {
  return themeUrls[`../styles/themes/${theme}.css`];
}

/** What every layout page loads first, as the build named it. */
export function pageAssets(theme: string): HintedAsset[] {
  return [
    { url: globalStylesheet, as: "style" },
    { url: themeStylesheet(theme), as: "style" },
    { url: fontUrl, as: "font", type: "font/woff2" },
  ];
}
