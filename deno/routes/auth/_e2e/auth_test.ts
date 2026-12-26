import { AuthPage } from "./auth-page.ts";
import { expect, setup } from "#/e2e/base.ts";
import { uniqueName } from "#/e2e/helpers.ts";

// Login seeds a session instead of driving Auth0, which has no test tenant.

Deno.test("a logged-in player sees their email on their profile", async () => {
  const { page, asUser, logIn, teardown } = await setup();
  try {
    const email = `${uniqueName("e2e")}@example.com`;
    await asUser({ name: "e2elog", email });
    await logIn();
    const authPage = await new AuthPage(page).goto();

    await expect(authPage.email(email)).toBeVisible();
  } finally {
    await teardown();
  }
});

Deno.test("a logged-in player who logs out is logged out", async () => {
  const { page, asUser, logIn, teardown } = await setup();
  try {
    const email = `${uniqueName("e2e")}@example.com`;
    await asUser({ name: "e2eout", email });
    await logIn();
    const authPage = await new AuthPage(page).goto();

    await authPage.logoutLink.click();

    await expect(authPage.loginLink).toBeVisible();
  } finally {
    await teardown();
  }
});

Deno.test("a visitor who chooses to log in is sent to Auth0", async () => {
  const { page, teardown } = await setup();
  try {
    const authPage = await new AuthPage(page).goto();

    await authPage.loginLink.click();

    await authPage.waitForAuth0();
  } finally {
    await teardown();
  }
});
