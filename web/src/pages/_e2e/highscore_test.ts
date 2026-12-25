// oxlint-disable skub/use-at-alias -- e2e/ is outside the @/ alias
import { expect, test } from "@playwright/test";

import {
  addUserCookie,
  getAuthoredLevel,
  getLatestPuzzleSlug,
  getPuzzleSolution,
  seedSolution,
  seedUser,
  uniqueName,
} from "../../../e2e/helpers.ts";
import { HighscorePage } from "./highscore-page.ts";

test("a player who solves a puzzle is on the all-time high score", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2erik") });
  await addUserCookie(context, user.id);
  await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });

  const highscore = new HighscorePage(page);
  await highscore.goto({
    period: "all",
    level: await getAuthoredLevel("karla"),
  });

  await expect(highscore.playerByName(user.name)).toBeVisible();
});

test("a player with a solution this week is on the weekly high score", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2ewen") });
  await addUserCookie(context, user.id);
  const slug = await getLatestPuzzleSlug();
  await seedSolution({
    puzzleSlug: slug,
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution(slug),
  });

  const highscore = new HighscorePage(page);
  await highscore.goto({ level: await getAuthoredLevel(slug) });

  await expect(highscore.playerByName(user.name)).toBeVisible();
});

test("a player follows the Easy link to the easy board", async ({
  page,
  context,
}) => {
  const user = await seedUser({ name: uniqueName("e2esben") });
  await addUserCookie(context, user.id);
  // karla is an easy puzzle, so the solve counts on the easy board only.
  await seedSolution({
    puzzleSlug: "karla",
    userId: user.id,
    name: user.name,
    moves: await getPuzzleSolution("karla"),
  });

  const highscore = new HighscorePage(page);
  await highscore.goto({ period: "all" });
  await highscore.levelLink("Easy").click();

  await expect(highscore.playerByName(user.name)).toBeVisible();
});
