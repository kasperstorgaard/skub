import { PuzzlePage } from "./puzzle-page.ts";
import { expect, setup } from "#/e2e/base.ts";

Deno.test("a puzzle page advertises a share image for the puzzle", async () => {
  const { page, teardown } = await setup();
  try {
    await new PuzzlePage(page).goto("karla");

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/puzzles\/karla\/og-image$/,
    );
  } finally {
    await teardown();
  }
});

Deno.test("the share image of a puzzle is an SVG", async () => {
  const { page, teardown } = await setup();
  try {
    await new PuzzlePage(page).goto("karla");
    const url = await page.locator('meta[property="og:image"]')
      .getAttribute("content");

    const response = await page.request.get(url!);

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    expect(await response.text()).toContain("<svg");
  } finally {
    await teardown();
  }
});
