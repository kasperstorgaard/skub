import { PuzzlePage } from "./puzzle-page.ts";
import { expect, setup } from "#/e2e/base.ts";

Deno.test("a puzzle page advertises its share image, an SVG of the puzzle", async () => {
  const { page, teardown } = await setup();
  try {
    await new PuzzlePage(page).goto("karla");
    const url = await page.locator('meta[property="og:image"]')
      .getAttribute("content") ?? "";

    const response = await page.request.get(url);

    expect(response.url()).toMatch(/\/puzzles\/karla\/og-image$/);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
  } finally {
    await teardown();
  }
});
