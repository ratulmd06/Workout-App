import { expect, type Page, test } from "@playwright/test";

async function start(page: Page, who: "Alex" | "Sam" = "Alex") {
  await page.goto("/?demo");
  await page.getByRole("button", { name: `Continue as ${who}` }).click();
  await expect(page.getByRole("status")).toHaveText("Synced");
}
async function choose(page: Page) {
  await page.getByRole("button", { name: "Explore Programs", exact: true }).click();
  await page.getByRole("button", { name: /Push, Pull, Legs/ }).first().click();
  await page.getByRole("button", { name: "Start program" }).click();
  await page.getByRole("button", { name: "Start Workout" }).click();
}
async function logSet(page: Page, n: number, weight: string, reps: string) {
  const card = page.getByRole("region", { name: "Incline Dumbbell Press" });
  await card.getByLabel(`Set ${n} weight`).fill(weight);
  await card.getByLabel(`Set ${n} reps`).fill(reps);
  await card.getByRole("button", { name: `Set ${n} done` }).click();
  await expect(card.getByRole("button", { name: `Set ${n} done` })).toHaveAttribute("aria-pressed", "true");
}

test("logs a workout offline, survives a restart, and syncs later", async ({ page, context }) => {
  await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await choose(page);
  await logSet(page, 1, "95", "10");
  await logSet(page, 3, "165", "8");
  await expect(page.getByText(/New record: Incline Dumbbell Press/)).toBeVisible();

  await page.close();
  const again = await context.newPage();
  await again.goto("/");
  await expect(again.getByText("2 of", { exact: false })).toBeVisible();
  await expect(again.getByRole("region", { name: "Incline Dumbbell Press" }).getByLabel("Set 3 weight")).toHaveValue("165");
  await again.getByRole("button", { name: "Finish" }).click();
  await again.getByRole("button", { name: "Save workout" }).click();
  await expect(again.getByRole("status")).toContainText("5 waiting");

  await context.setOffline(false);
  await expect(again.getByRole("status")).toHaveText("Synced");
  await again.getByRole("button", { name: /Workout Logs/ }).click();
  await expect(again.getByText("2,270 lb")).toBeVisible();
});

test("rest timer is right after the app was away", async ({ page }) => {
  await page.clock.install();
  await start(page);
  await choose(page);
  await logSet(page, 3, "155", "8");
  await expect(page.getByRole("timer")).toHaveText(/2:30|2:29/);
  await page.clock.fastForward(100_000);
  await expect(page.getByRole("timer")).toHaveText(/0:50|0:49|0:48/);
  await page.clock.fastForward(100_000);
  await expect(page.getByRole("timer")).toHaveText("Go");
});

test("two people keep separate logs and share only the streak", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("region", { name: "Shared streak" })).toContainText("5 weeks together");
  await expect(page.getByText("Sam: not there yet")).toBeVisible();
  await choose(page);
  await logSet(page, 3, "222", "8");
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("You: 1 of 4 workouts")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Synced");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.getByRole("button", { name: "Continue as Sam" }).click();
  await expect(page.getByRole("status")).toHaveText("Synced");
  await expect(page.getByText("You: 0 of 4 workouts")).toBeVisible();
  await expect(page.getByText("Pick a program")).toBeVisible();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  await expect(page.locator("details")).toHaveCount(20);
  await expect(page.getByText("222")).toHaveCount(0);
});
