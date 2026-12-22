import { ErrorPage } from "./error-page.ts";
import { expect, setup } from "#/e2e/base.ts";

Deno.test("a visitor who opens an unknown URL sees that the page is not found", async () => {
  const { page, teardown } = await setup();
  try {
    const errorPage = new ErrorPage(page);
    await errorPage.goto();

    await expect(errorPage.heading).toBeVisible();
  } finally {
    await teardown();
  }
});

Deno.test("a visitor who opens an unknown URL is told the page doesn't exist", async () => {
  const { page, teardown } = await setup();
  try {
    const errorPage = new ErrorPage(page);
    await errorPage.goto();

    await expect(errorPage.message).toBeVisible();
  } finally {
    await teardown();
  }
});

Deno.test("an unknown URL answers with a 404 status", async () => {
  const { page, teardown } = await setup();
  try {
    const errorPage = new ErrorPage(page);
    const response = await errorPage.goto();

    expect(response?.status()).toBe(404);
  } finally {
    await teardown();
  }
});

Deno.test("a visitor on the not-found page can go back home", async () => {
  const { page, teardown } = await setup();
  try {
    const errorPage = new ErrorPage(page);
    await errorPage.goto();
    await errorPage.backLink.click();

    await expect(page).toHaveURL(/\/$/);
  } finally {
    await teardown();
  }
});

Deno.test("without js - a visitor who opens an unknown URL sees that the page is not found", async () => {
  const { page, teardown } = await setup({ javaScriptEnabled: false });
  try {
    const errorPage = new ErrorPage(page);
    await errorPage.goto();

    await expect(errorPage.heading).toBeVisible();
  } finally {
    await teardown();
  }
});
