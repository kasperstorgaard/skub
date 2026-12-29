// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import { addUserCookie, seedUser, uniqueName } from "../../../e2e/helpers.ts";

for (const path of ["/", "/highscore", "/profile"]) {
  test(`a player sends feedback about the game from ${path} and is thanked`, async ({
    page,
    context,
  }) => {
    const user = await seedUser({ name: uniqueName("e2egfb") });
    await addUserCookie(context, user.id);
    await page.goto(path);

    await page.getByRole("link", { name: "Send feedback" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Message").fill("Lovely game");
    await dialog.getByRole("button", { name: "Send" }).click();

    await expect(dialog.getByRole("heading")).toHaveText("Thanks!");
  });
}
