import { expect, test } from "@playwright/test";

import { ErrorPage } from "./error-page.ts";

test("a visitor who opens an unknown URL sees that the page is not found", async ({
  page,
}) => {
  const errorPage = new ErrorPage(page);
  await errorPage.goto();

  await expect(errorPage.heading).toBeVisible();
});

test("a visitor who opens an unknown URL is told the page doesn't exist", async ({
  page,
}) => {
  const errorPage = new ErrorPage(page);
  await errorPage.goto();

  await expect(errorPage.message).toBeVisible();
});

test("an unknown URL answers with a 404 status", async ({ page }) => {
  const errorPage = new ErrorPage(page);
  const response = await errorPage.goto();

  expect(response?.status()).toBe(404);
});

test("a visitor on the not-found page can go back home", async ({ page }) => {
  const errorPage = new ErrorPage(page);
  await errorPage.goto();
  await errorPage.backLink.click();

  await expect(page).toHaveURL(/\/$/);
});
