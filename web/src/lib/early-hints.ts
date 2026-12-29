export type HintedAsset =
  | { url: string; as: "style" }
  | { url: string; as: "font"; type: string };

/** A `Link` header value that makes the edge send these as Early Hints. */
export function buildLinkHeader(assets: HintedAsset[]): string {
  return assets
    .map((asset) =>
      asset.as === "font"
        ? `<${asset.url}>; rel=preload; as=font; type=${asset.type}; crossorigin`
        : `<${asset.url}>; rel=preload; as=style`,
    )
    .join(", ");
}
