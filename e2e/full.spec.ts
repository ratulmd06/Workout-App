import { expect, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  await page.goto("/?demo");
  await page.getByRole("button", { name: "Continue as Alex" }).click();
  await expect(page.getByRole("status")).toHaveText("Synced");
});
const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();
const menu = async (page: Page, name: string) => { await page.getByRole("button", { name: "Menu" }).click(); await page.getByRole("dialog").getByRole("button", { name }).click(); };
/** Nothing may stick out of a phone screen. */
const fits = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("logs food, edits it, saves a meal and removes it", async ({ page }) => {
  await tab(page, "Nutrition");
  await expect(page.getByText(/of 2[\d,]+$/)).toBeVisible();
  await page.getByRole("button", { name: "Search Food" }).click();
  await page.getByLabel("Food or barcode number").fill("egg");
  await page.getByRole("button", { name: /^Egg 1 large/ }).click();
  await page.getByLabel(/Servings of/).fill("3");
  await expect(page.getByText(/^216 calories/)).toBeVisible();
  await page.getByRole("button", { name: "Log food" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Calories" })).toContainText("216");

  await page.getByRole("button", { name: "Search Food" }).click();
  await page.getByRole("button", { name: "Quick Cals" }).click();
  await page.getByLabel("Protein (g)").fill("30");
  await page.getByLabel("Fat (g)").fill("10");
  await page.getByRole("button", { name: "Log food" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Calories" })).toContainText("426");

  await page.getByRole("button", { name: /as a meal/ }).click();
  await page.getByLabel("Meal name").fill("Breakfast");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: /^Egg 3 ×/ }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Calories" })).toContainText("210");
  await page.getByRole("button", { name: "Search Food" }).click();
  await page.getByRole("button", { name: "Saved" }).click();
  await page.getByRole("button", { name: /^Breakfast/ }).click();
  await page.getByRole("button", { name: "Log food" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Calories" })).toContainText("636");
  await fits(page);
});

test("packaged food search reads Open Food Facts and survives it being down", async ({ page }) => {
  let up = true;
  await page.route("https://world.openfoodfacts.org/**", (route) => up
    ? route.fulfill({ json: { products: [{ product_name: "Oat Bar", brands: "Acme", nutriments: { "energy-kcal_100g": 400, proteins_100g: 10, carbohydrates_100g: 60, fat_100g: "12" } }, { brands: "No name" }] } })
    : route.abort());
  await tab(page, "Nutrition");
  await page.getByRole("button", { name: "Search Food" }).click();
  await page.getByLabel("Food or barcode number").fill("oat bar");
  await page.getByRole("button", { name: "Packaged" }).click();
  await expect(page.getByRole("button", { name: /Oat Bar \(Acme\)/ })).toBeVisible();
  up = false;
  await page.getByRole("button", { name: "Packaged" }).click();
  await expect(page.getByText(/Couldn't reach Open Food Facts/)).toBeVisible();
});

test("weighs in, and the dashboard shows it", async ({ page }) => {
  await tab(page, "Dashboard");
  await page.getByRole("button", { name: "Weigh In", exact: true }).click();
  await page.getByLabel("Weight (lb)").fill("183,5");
  await page.getByRole("button", { name: "Log weight" }).click();
  await expect(page.locator(".big")).toContainText("183.5");
  await expect(page.getByRole("img", { name: /^Bodyweight|^Body weight/ })).toBeVisible();
  await expect(page.getByText("Workouts Completed").first()).toBeVisible();
  await fits(page);
});

test("builds a workout with a superset, schedules it and starts it", async ({ page }) => {
  await page.getByRole("button", { name: /Workout Builder/ }).click();
  await page.getByRole("button", { name: "Build a Workout" }).click();
  await page.getByLabel("Name").fill("Hotel Gym");
  for (const name of ["Goblet Squat", "Push-Up", "Ab Wheel Rollout"]) {
    await page.getByRole("button", { name: "Add Exercise" }).click();
    await page.getByLabel("Search exercises").fill(name);
    await page.getByRole("dialog").getByRole("button", { name: new RegExp(`^${name}`) }).click();
  }
  for (const box of await page.getByLabel("Superset with the one above").all()) await box.check();
  await page.getByRole("group", { name: "Push-Up" }).getByLabel("Set 1 reps").fill("lots");
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByRole("alert")).toContainText("Push-Up: write reps");
  await page.getByRole("group", { name: "Push-Up" }).getByLabel("Set 1 reps").fill("15-20");
  await fits(page);
  await page.getByRole("button", { name: "Save workout" }).click();
  await page.getByText("Hotel Gym").click();
  await expect(page.getByText("A1/A2/A3 series")).toBeVisible();
  await expect(page.getByText("Tri-set")).toBeVisible();

  await page.getByRole("button", { name: "‹ Workout" }).click();
  await menu(page, "Calendar");
  await page.getByLabel("Schedule a workout").selectOption({ label: "Hotel Gym" });
  await expect(page.getByRole("listitem").filter({ hasText: "Hotel Gym" })).toContainText("Scheduled");
  await fits(page);
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await page.getByRole("button", { name: "Start Workout" }).first().click();
  await expect(page.getByRole("heading", { name: "Hotel Gym" })).toBeVisible();

  await page.getByRole("button", { name: "Options for Push-Up" }).click();
  await page.getByLabel("Note").fill("Feet on the bench");
  await page.getByRole("button", { name: "Swap for another exercise" }).click();
  await page.getByLabel("Search exercises").fill("dip");
  await page.getByRole("dialog").getByRole("button", { name: /^Dip/ }).click();
  await expect(page.getByRole("region", { name: "Dip", exact: true })).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Discard workout" }).click();
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(page.getByRole("region", { name: "Shared streak" })).toBeVisible();
});

test("adds an exercise and deletes a workout from the logs", async ({ page }) => {
  await page.getByRole("button", { name: /Exercise Library/ }).click();
  await page.getByRole("button", { name: "Add your own" }).click();
  await page.getByLabel("Name").fill("Zercher Carry");
  await page.getByLabel("How to do it").fill("Hold the bar in your elbows.");
  await page.getByRole("button", { name: "Save exercise" }).click();
  await page.getByLabel("Search exercises").fill("zercher");
  await page.getByRole("button", { name: /^Zercher Carry/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Hold the bar in your elbows.");
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  const rows = page.locator("details");
  await expect(rows).toHaveCount(20);
  await rows.first().locator("summary").click();
  await rows.first().getByRole("button", { name: "Delete workout" }).click();
  await rows.first().getByRole("button", { name: "Delete for good" }).click();
  await expect(rows).toHaveCount(19);
});

test("changes name, goal, units and targets, and shows medals", async ({ page }) => {
  await tab(page, "More");
  await page.getByLabel("Name your partner sees").fill("Ali");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Name saved")).toBeVisible();
  await page.getByRole("group", { name: "Workouts a week" }).getByRole("button", { name: "3" }).click();
  await expect(page.getByText(/Goal saved/)).toBeVisible();
  await page.getByRole("button", { name: "Kilograms" }).click();
  await expect(page.getByLabel("Height (cm)")).toHaveValue("180");
  await page.getByText("Set custom macros").click();
  await page.getByLabel("Protein (g)").fill("200");
  await page.getByLabel("Carbs (g)").fill("200");
  await page.getByLabel("Fat (g)").fill("70");
  await page.getByRole("button", { name: "Use 2,230 calories" }).click();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download a backup" }).click();
  expect((await file).suggestedFilename()).toMatch(/^workout-backup-.*\.json$/);
  await fits(page);
  await page.getByRole("button", { name: /Achievements/ }).click();
  await expect(page.getByText(/Earned, 25 XP/)).toBeVisible();
  await tab(page, "Nutrition");
  await expect(page.getByText("of 2230")).toBeVisible();
  await tab(page, "Workout");
  await expect(page.getByText("You: 0 of 3 workouts")).toBeVisible();
});

test("a workout in progress comes back after the phone's data is wiped", async ({ page }) => {
  await page.getByRole("button", { name: "Start Day 1" }).click();
  const card = page.getByRole("region").first();
  await card.getByLabel("Set 1 weight").fill("40");
  await card.getByRole("button", { name: "Set 1 done" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("demo-cloud-4")!.includes('"openWorkout'.slice(1)) && /"weight":40/.test(localStorage.getItem("demo-cloud-4")!)), { timeout: 10000 }).toBe(true);
  await page.evaluate(async () => { for (const d of await indexedDB.databases()) indexedDB.deleteDatabase(d.name!); });
  await page.reload();
  await expect(page.getByText(/^1 of \d+ sets logged/)).toBeVisible();
  await page.getByRole("button", { name: "Continue workout" }).click();
  await expect(page.getByRole("region").first().getByLabel("Set 1 weight")).toHaveValue("40");
});

test("builds a private program and starts it", async ({ page }) => {
  await page.getByRole("button", { name: /^Workout Builder/ }).click();
  for (const title of ["Day One", "Day Two"]) {
    await page.getByRole("button", { name: "Build a Workout" }).click();
    await page.getByLabel("Name", { exact: true }).fill(title);
    await page.getByRole("button", { name: "Add Exercise" }).click();
    await page.getByRole("dialog").getByRole("listitem").first().getByRole("button").click();
    await page.getByLabel("Set 1 reps").fill("Max");
    await page.getByRole("button", { name: "Save workout" }).click();
  }
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await menu(page, "Structured programs");
  await page.getByRole("button", { name: "Build a Program" }).click();
  await page.getByLabel("Program name").fill("My Block");
  await page.getByLabel("Level").selectOption("Intermediate");
  await page.getByLabel("Type").selectOption("Performance");
  await page.getByLabel("Description").fill("One long line about what this program is for, so it has to wrap on a phone.");
  await page.getByLabel("Times through").fill("4");
  await page.getByRole("button", { name: "Add workout day" }).click();
  await page.getByRole("button", { name: "Add rest day" }).click();
  await page.getByRole("button", { name: "Add workout day" }).click();
  await page.getByLabel("Day 3", { exact: true }).selectOption({ label: "Day Two" });
  await fits(page);
  await page.getByRole("button", { name: "Save program" }).click();
  await expect(page.getByRole("region", { name: "Show Prep" })).toContainText("No programs yet.");
  await page.getByRole("region", { name: "Performance" }).getByRole("button", { name: /^My Block.*Intermediate/ }).click();
  await expect(page.getByText("Intermediate", { exact: true })).toBeVisible();
  await expect(page.getByText(/^One long line/)).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Start program" }).click();
  await expect(page.getByRole("heading", { name: "Day One" })).toBeVisible();
  await expect(page.getByRole("button", { name: "My Block › Phase 1" })).toBeVisible();
  await page.getByRole("button", { name: "Start Day 1" }).click();
  const card = page.getByRole("region").first();
  await expect(card.getByLabel("Set 1 reps")).toHaveAttribute("placeholder", "Max");
  await card.getByLabel("Set 1 weight").fill("20");
  await card.getByLabel("Set 1 reps").fill("14");
  await card.getByRole("button", { name: "Set 1 done" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByRole("heading", { name: "Day Two" })).toBeVisible();
});

test("looks at a later phase without leaving the current one", async ({ page }) => {
  const base = { day: null, deleted: false, updated_at: "2026-12-01T00:00:00.000Z" };
  const routine = (id: string, title: string) => ({ ...base, id, kind: "routine", data: { title, program: "program:two", exercises: [{ series: "A", exerciseId: "row", sets: [{ type: "WRK", reps: [8, 8], rest: 60 }] }] } });
  const two = { workouts: [], sets: [], records: [routine("w1", "Early Day"), routine("w2", "Later Day"),
    { ...base, id: "program:two", kind: "setting", data: { value: { name: "Two Phases", rounds: 2, days: ["w1", "rest"], later: [{ rounds: 2, days: ["w2", "rest"] }] } } }] };
  await tab(page, "More");
  await page.getByLabel("Bring back a backup").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(two)) });
  await expect(page.getByText("Brought back 3 entries")).toBeVisible();
  await tab(page, "Workout");
  await menu(page, "Structured programs");
  await page.getByRole("button", { name: /^Two Phases/ }).click();
  await page.getByRole("button", { name: "Start program" }).click();
  await page.getByRole("button", { name: "Two Phases › Phase 1" }).click();
  await page.getByRole("button", { name: "Phase 1 ›" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Phase 2/ }).click();
  await expect(page.locator(".days li").first()).toContainText("Later Day");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await fits(page);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: "Two Phases › Phase 1" })).toBeVisible();
  await page.getByRole("button", { name: "Two Phases › Phase 1" }).click();
  await page.getByRole("button", { name: "Phase 1 ›" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Phase 2/ }).click();
  await page.getByRole("button", { name: "Switch to Phase 2" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Switch", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Start Day/ })).toBeVisible();
});

test("a damaged backup entry is skipped and every tab still opens", async ({ page }) => {
  await tab(page, "More");
  const bad = { workouts: [], sets: [], records: [{ id: "z", kind: "weigh", day: "2026-12-24", updated_at: new Date().toISOString() }] };
  await page.getByLabel("Bring back a backup").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(bad)) });
  await expect(page.getByText("Nothing was missing. Skipped 1 damaged")).toBeVisible();
  for (const name of ["Dashboard", "Nutrition", "Workout", "More"]) { await tab(page, name); await expect(page.getByRole("heading").first()).toBeVisible(); }
});

test("a plan from a removed program leaves the app working and the logs whole", async ({ page }) => {
  await tab(page, "More");
  const old = { workouts: [], sets: [], records: [{ id: "setting:plan", kind: "setting", day: null, deleted: false, updated_at: new Date().toISOString(), data: { value: { programId: "ppl", level: "Advanced", startedOn: "2026-12-24T00:00:00.000Z" } } }] };
  await page.getByLabel("Bring back a backup").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(old)) });
  await expect(page.getByText(/Brought back 1/)).toBeVisible();
  await tab(page, "Workout");
  await expect(page.getByRole("heading", { name: "Pick a program" })).toBeVisible();
  await menu(page, "Calendar");
  await expect(page.getByLabel("Schedule a workout")).toBeVisible();
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  await expect(page.locator("details")).toHaveCount(20);
});

test("a program's own workout is kept out of Workout Builder and edited in the program", async ({ page }) => {
  await tab(page, "More");
  const at = new Date().toISOString();
  const file = { workouts: [], sets: [], records: [
    { id: "w1", kind: "routine", day: null, deleted: false, updated_at: at, data: { title: "Heavy Day", program: "program:x", exercises: [{ series: "A", exerciseId: "bench", tempo: "3-0-1-0", sets: [10, 8, 6].map((n) => ({ type: "WRK", reps: [n, n], rest: 90 })) }] } },
    { id: "program:x", kind: "setting", day: null, deleted: false, updated_at: at, data: { value: { name: "My Split", rounds: 3, days: ["w1", "rest", "rest", "rest", "rest", "rest", "rest"] } } },
  ] };
  await page.getByLabel("Bring back a backup").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await expect(page.getByText(/Brought back 2/)).toBeVisible();
  await tab(page, "Workout");
  await page.getByRole("button", { name: /^Workout Builder/ }).click();
  await expect(page.getByText("Push A")).toBeVisible();
  await expect(page.getByText("Heavy Day")).toHaveCount(0);
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await menu(page, "Structured programs");
  await page.getByRole("button", { name: /^My Split/ }).click();
  await page.getByRole("button", { name: /Heavy Day/ }).first().click();
  await expect(page.getByText("Reps: 10 8 6")).toBeVisible();
  await expect(page.getByText("Tempo: 3/0/1/0")).toBeVisible();
  await page.getByRole("button", { name: "Edit workout" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Heavier Day");
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByRole("heading", { name: "Heavier Day" })).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Start program" }).click();
  await expect(page.getByRole("button", { name: "My Split › Phase 1" })).toBeVisible();
  await page.getByRole("button", { name: /^Workout Builder/ }).click();
  await expect(page.getByText("Heavier Day")).toHaveCount(0);
});

test("shows every day, marks one off, changes the order and restarts", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Push A" })).toBeVisible();
  await page.getByRole("button", { name: "Day 3, rest" }).click();
  await expect(page.getByRole("heading", { name: "Rest Day" })).toBeVisible();
  await page.getByRole("button", { name: "Day 1, Push A" }).click();
  await fits(page);
  await page.getByRole("button", { name: "View workout" }).click();
  await expect(page.getByText("C1/C2 series")).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Schedule" }).click();
  await page.getByRole("button", { name: "Add to calendar" }).click();
  await expect(page.getByText(/^Scheduled for/)).toBeVisible();
  await page.getByRole("button", { name: "Mark Off" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mark Off" }).click();
  await expect(page.getByRole("button", { name: "Start Day 2" })).toBeVisible();
  await expect(page.getByText("You: 1 of 4 workouts")).toBeVisible();

  await page.getByRole("button", { name: "Sample Split › Phase 1" }).click();
  const rows = page.locator(".days li");
  await expect(rows).toHaveCount(28);
  await expect(rows.nth(0)).toContainText("Done");
  await expect(rows.nth(2)).toContainText("Rest Day");
  await fits(page);
  const grip = (n: number) => page.getByRole("button", { name: `Move day ${n}`, exact: true });
  await expect(grip(1)).toHaveCount(0);
  await grip(4).evaluate((e) => e.scrollIntoView({ block: "center" }));
  const from = (await grip(4).boundingBox())!;
  const to = (await grip(2).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 30, { steps: 5 });
  await page.mouse.move(to.x + 20, to.y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(rows.nth(1)).toContainText("Legs A");
  await expect(rows.nth(2)).toContainText("Pull A");
  await expect(rows).toHaveCount(28);
  await page.getByRole("button", { name: "Reset order" }).click();
  await expect(rows.nth(1)).toContainText("Pull A");
  await page.getByRole("button", { name: "Overview" }).click();
  await expect(page.getByText("Workout split")).toBeVisible();
  await expect(page.locator(".splitdays li")).toHaveCount(7);
  await page.getByRole("button", { name: "Back" }).click();

  await menu(page, "Restart phase");
  await page.getByRole("dialog").getByRole("button", { name: "Restart", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start Day 1" })).toBeVisible();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  await expect(page.locator("details")).toHaveCount(21);
});
