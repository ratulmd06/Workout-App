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
  for (const name of ["Goblet Squat", "Push Up", "Ab Wheel Rollout"]) {
    await page.getByRole("button", { name: "Add Exercise" }).click();
    await page.getByLabel("Search exercises").fill(name);
    await page.getByRole("dialog").getByRole("button", { name: new RegExp(`^${name}`) }).click();
  }
  for (const box of await page.getByLabel("Superset with the one above").all()) await box.check();
  await page.getByRole("group", { name: "Push Up" }).getByLabel("Set 1 reps").fill("lots");
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByRole("alert")).toContainText("Push Up: write reps");
  await page.getByRole("group", { name: "Push Up" }).getByLabel("Set 1 reps").fill("15-20");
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

  await page.getByRole("button", { name: "Options for Push Up" }).click();
  await page.getByRole("button", { name: /^Notes/ }).click();
  await page.getByLabel("Note", { exact: true }).fill("Feet on the bench");
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Note: Feet on the bench")).toBeVisible();
  await page.getByRole("button", { name: "Options for Push Up" }).click();
  await page.getByRole("button", { name: /^Swap Exercise/ }).click();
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
  await rows.first().getByRole("button", { name: "Delete it" }).click();
  await expect(rows).toHaveCount(19);
});

test("changes name, goal and units, and shows medals", async ({ page }) => {
  await tab(page, "More");
  await page.getByRole("button", { name: /Manage Profile/ }).click();
  await page.getByRole("button", { name: /^Name/ }).click();
  await page.getByLabel("Name your partner sees").fill("Ali");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Name saved")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ali" })).toBeVisible();
  await page.getByRole("button", { name: /^Workouts a Week/ }).click();
  await page.getByRole("group", { name: "Workouts a week" }).getByRole("button", { name: "3" }).click();
  await expect(page.getByText(/Goal saved/)).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "‹ More" }).click();
  await expect(page.getByText("Everything is saved in this browser")).toBeVisible();
  await page.getByRole("button", { name: /^Units US/ }).click();
  await page.getByRole("button", { name: "Kilograms" }).click();
  await expect(page.getByRole("button", { name: /^Units Metric/ })).toBeVisible();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Download a Backup/ }).click();
  expect((await file).suggestedFilename()).toMatch(/^workout-backup-.*\.json$/);
  await expect(page.getByText(/^Last file/)).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: /Achievements/ }).click();
  await expect(page.getByText(/Earned, 25 XP/)).toBeVisible();
  await tab(page, "Workout");
  await expect(page.getByText("You: 0 of 3 workouts")).toBeVisible();
});

test("a workout in progress comes back after the phone's data is wiped", async ({ page }) => {
  await page.getByRole("button", { name: "Start Day 1" }).click();
  const card = page.getByRole("region").first();
  await card.getByLabel("Set 1 weight").fill("40");
  await card.getByRole("button", { name: "Set 1 done" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("demo-cloud-8")!.includes('"openWorkout'.slice(1)) && /"weight":40/.test(localStorage.getItem("demo-cloud-8")!)), { timeout: 10000 }).toBe(true);
  await page.evaluate(async () => { for (const d of await indexedDB.databases()) indexedDB.deleteDatabase(d.name!); });
  await page.reload();
  await expect(page.getByText(/^1 of \d+ sets logged/)).toBeVisible();
  await page.getByRole("button", { name: "Continue workout" }).click();
  await expect(page.getByRole("region").first().getByLabel("Set 1 weight")).toHaveValue("40");
});

test("a program can't be edited or deleted, and changes during a workout stay in that workout", async ({ page }) => {
  await tab(page, "More");
  const base = { day: null, deleted: false, updated_at: "2026-12-01T00:00:00.000Z" };
  const routine = (id: string, title: string) => ({ ...base, id, kind: "routine", data: { title, program: "program:block", exercises: [{ series: "A", exerciseId: "row", tempo: "3-0-1-0", sets: [[0, 0], [8, 8], [6, 6]].map((reps) => ({ type: "WRK", reps, rest: 60 })) }, { series: "B", exerciseId: "own-lift", sets: [{ type: "WRK", reps: [8, 8], rest: 60 }] }] } });
  const file = { workouts: [], sets: [], records: [routine("w1", "Day One"), routine("w2", "Day Two"),
    { ...base, id: "own-lift", kind: "exercise", data: { name: "Zercher Carry", primary: "Core", secondary: [], equipment: "Barbell" } },
    { ...base, id: "program:block", kind: "setting", data: { value: { name: "My Block", level: "Intermediate", group: "Performance", about: "One long line about what this program is for, so it has to wrap on a phone.", rounds: 4, days: ["w1", "rest", "w2"] } } }] };
  await page.getByLabel("Bring back a backup").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await expect(page.getByText("Brought back 4 entries")).toBeVisible();
  await tab(page, "Workout");
  await page.getByRole("button", { name: /^Workout Builder/ }).click();
  await expect(page.getByText("Workouts you build show up here.")).toBeVisible();
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await page.getByRole("button", { name: /Exercise Library/ }).click();
  await page.getByLabel("Search exercises").fill("zercher");
  await page.getByRole("button", { name: /^Zercher Carry/ }).click();
  await expect(page.getByRole("dialog").getByText("You haven't logged this one yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Delete/ })).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "‹ Workout" }).click();

  await menu(page, "Structured programs");
  const types = page.getByRole("group", { name: "Type" });
  await expect(types.getByRole("button")).toHaveText(["Physique", "Performance"]);
  await types.getByRole("button", { name: "Performance" }).click();
  await page.getByRole("button", { name: /^My Block.*Intermediate/ }).click();
  await expect(page.getByText(/^One long line/)).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Overview" }).click();
  await expect(page.getByText("Workout split")).toBeVisible();
  await expect(page.getByRole("button", { name: /Edit|Delete/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Start program" }).click();
  await page.getByRole("button", { name: "View workout" }).click();
  await expect(page.getByText("Reps: Max 8 6")).toBeVisible();
  await expect(page.getByText("Tempo: 3/0/1/0")).toBeVisible();
  await expect(page.getByRole("button", { name: /Edit|Delete/ })).toHaveCount(0);
  await fits(page);
  await page.getByRole("button", { name: "Start Workout" }).click();

  await page.getByRole("button", { name: "Options for Zercher Carry" }).click();
  await page.getByRole("button", { name: "Leave out today" }).click();
  await expect(page.getByRole("region", { name: "Zercher Carry" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add an exercise" }).click();
  await page.getByLabel("Search exercises").fill("dip");
  await page.getByRole("dialog").getByRole("button", { name: /^Dip/ }).click();
  await expect(page.getByRole("region", { name: "Dip", exact: true })).toBeVisible();
  await fits(page);
  const card = page.getByRole("region").first();
  await expect(card.getByLabel("Set 1 reps")).toHaveAttribute("placeholder", "Max");
  await card.getByLabel("Set 1 weight").fill("20");
  await card.getByLabel("Set 1 reps").fill("14");
  await card.getByRole("button", { name: "Set 1 done" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByRole("heading", { name: "Day Two" })).toBeVisible();
  await page.getByRole("button", { name: "My Block › Phase 1" }).click();
  await page.getByRole("button", { name: /Day One/ }).first().click();
  await expect(page.getByText("Zercher Carry")).toBeVisible();
  await expect(page.getByText("Dip", { exact: true })).toHaveCount(0);
});

test("finds an on-demand workout, keeps it as a favorite and holds a timed set", async ({ page }) => {
  await page.getByRole("button", { name: /^On Demand/ }).click();
  await expect(page.locator(".cards li")).toHaveCount(2);
  await page.getByRole("button", { name: "Arms", exact: true }).click();
  await expect(page.locator(".cards li")).toHaveCount(1);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await fits(page);
  await page.getByRole("button", { name: /^Hotel Room Circuit/ }).click();
  await expect(page.getByText("Time: 40s 40s 40s")).toBeVisible();
  await expect(page.getByRole("button", { name: /Edit|Delete/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Favorite" }).click();
  await expect(page.getByRole("button", { name: "Favorite" })).toHaveAttribute("aria-pressed", "true");
  await fits(page);
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Favorites" }).click();
  await page.getByRole("button", { name: /^Hotel Room Circuit ★/ }).click();
  await page.getByRole("button", { name: "Start Workout" }).click();
  const card = page.getByRole("region", { name: "Push Up" });
  await card.getByRole("button", { name: "Start the 40 second timer" }).first().click();
  await expect(page.getByRole("timer")).toHaveText(/^0:(40|39)$/);
  await card.getByRole("button", { name: "Set 1 done" }).click();
  await expect(card.getByLabel("Set 1 seconds")).toHaveValue("40");
  await fits(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByRole("button", { name: "Sample Split › Phase 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start Day 1" })).toBeVisible();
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
  await page.getByRole("button", { name: "Other", exact: true }).click();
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
  for (const name of ["Dashboard", "Workout", "More"]) { await tab(page, name); await expect(page.getByRole("heading").first()).toBeVisible(); }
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

test("shows how to do an exercise with an animation and steps", async ({ page }) => {
  await page.getByRole("button", { name: /Exercise Library/ }).click();
  await page.getByLabel("Search exercises").fill("goblet");
  await page.getByRole("button", { name: /^Goblet Squat/ }).click();
  const sheet = page.getByRole("dialog"), figure = sheet.getByRole("button", { name: "Pause the Goblet Squat animation" });
  await expect(figure.locator("canvas")).toBeVisible();
  await expect(sheet.getByText("Watch out for")).toBeVisible();
  await fits(page);
  await figure.click();
  await expect(sheet.getByRole("button", { name: "Play the Goblet Squat animation" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("keeps the dashboard the way it was arranged, and opens the pages behind it", async ({ page }) => {
  const parts = () => page.locator(".dashboard > div:not(.split)");
  await tab(page, "Dashboard");
  await expect(parts()).toHaveCount(8);
  await expect(page.getByRole("button", { name: /^Active program: Sample Split, 0 of 28/ })).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("switch", { name: "Habits" }).click();
  await expect(page.getByRole("switch", { name: "Habits" })).not.toBeChecked();
  await page.getByRole("button", { name: "Move Bodyweight" }).press("ArrowUp");
  await expect(page.locator(".parts li").nth(1)).toContainText("Bodyweight");
  const from = (await page.getByRole("button", { name: "Move Sets per Muscle" }).boundingBox())!;
  const to = (await page.getByRole("button", { name: "Move Active Program" }).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".parts li").first()).toContainText("Sets per Muscle");
  await fits(page);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("status")).toHaveText("Synced");
  await page.reload();
  await tab(page, "Dashboard");
  await expect(parts()).toHaveCount(7);
  await expect(parts().first()).toContainText("Sets per Muscle");
  await expect(parts().nth(2)).toContainText("Bodyweight");
  await page.getByRole("button", { name: /^Back Squat/ }).click();
  await expect(page.getByLabel("Exercise")).toHaveValue("squat");
  await fits(page);
  await page.getByRole("button", { name: "‹ Dashboard" }).click();
  await page.getByRole("button", { name: "See all: Bodyweight" }).click();
  await page.getByRole("button", { name: /^Delete weigh-in/ }).first().click();
  await expect(page.getByRole("button", { name: /^Delete weigh-in/ })).toHaveCount(11);
  await fits(page);
  await page.getByRole("button", { name: "‹ Dashboard" }).click();
  await page.getByRole("button", { name: "See all: Achievements" }).click();
  await expect(page.locator(".medals li")).toHaveCount(19);
});

test("shows a picture for every exercise, and a badge for the level", async ({ page }) => {
  await expect(page.locator(".today .level")).toHaveText("Intermediate");
  await page.getByRole("button", { name: /^On Demand/ }).click();
  await expect(page.locator(".cards .level")).toHaveText(["Beginner", "Intermediate"]);
  await page.getByRole("button", { name: "‹ Workout" }).click();
  await page.getByRole("button", { name: /Exercise Library/ }).click();
  await expect(page.locator(".pictured li")).toHaveCount(112);
  await expect(page.locator(".pictured li img")).toHaveCount(112);
});

test("changes a workout for today before starting it, and the program stays as it is", async ({ page }) => {
  await page.getByRole("button", { name: "View workout" }).click();
  const names = page.locator(".lifts h3");
  await expect(names.first()).toBeVisible();
  const written = await names.allTextContents();
  await page.getByRole("button", { name: `How to do ${written[0]}` }).click();
  await expect(page.getByRole("dialog").getByText("Watch out for")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Pause the/ })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Options for", exact: false }).first().click();
  await fits(page);
  await page.getByRole("button", { name: /^Rearrange Series/ }).click();
  await page.getByRole("button", { name: "Move series A" }).press("ArrowDown");
  await expect(page.locator(".parts li").first()).toContainText(written[1]);
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await expect(names.nth(1)).toHaveText(written[0]);
  await page.getByRole("button", { name: `Options for ${written[0]}` }).click();
  await page.getByRole("button", { name: /^Notes/ }).click();
  await page.getByLabel("Note", { exact: true }).fill("Seat on 4");
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: `Options for ${written[1]}` }).click();
  await page.getByRole("button", { name: /^Swap Exercise/ }).click();
  await page.getByLabel("Search exercises").fill("dip");
  await page.getByRole("dialog").getByRole("button", { name: /^Dip/ }).click();
  await expect(names.first()).toHaveText("Dip");
  await expect(page.getByText("Changed for today only")).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Start Workout" }).click();
  const cards = page.locator(".exercise h2");
  await expect(cards.first()).toHaveText("A Dip");
  await expect(cards.nth(1)).toHaveText(`B ${written[0]}`);
  await expect(page.getByText("Note: Seat on 4")).toBeVisible();

  await page.getByRole("button", { name: `Options for ${written[0]}` }).click();
  await page.getByRole("button", { name: /^Rearrange Series/ }).click();
  await page.getByRole("button", { name: "Move series B" }).press("ArrowUp");
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await expect(cards.first()).toHaveText(`A ${written[0]}`);
  await page.getByRole("button", { name: "Discard workout" }).click();
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await page.getByRole("button", { name: "View workout" }).click();
  await page.getByRole("button", { name: "Undo changes" }).click();
  await expect(names).toHaveText(written);
});

test("ends a program only after asking, and keeps the logs", async ({ page }) => {
  await menu(page, "End program");
  const ask = page.getByRole("dialog", { name: "End Sample Split?" });
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Start Day 1" })).toBeVisible();
  await menu(page, "End program");
  await ask.getByRole("button", { name: "End program" }).click();
  await expect(page.getByRole("heading", { name: "Pick a program" })).toBeVisible();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  await expect(page.locator("details")).toHaveCount(20);
});

test("asks for a backup file once a month", async ({ page }) => {
  const reminder = page.getByRole("region", { name: "Backup reminder" });
  await expect(page.getByRole("region", { name: "Shared streak" })).toBeVisible();
  await expect(reminder).toHaveCount(0);
  await page.clock.setSystemTime(Date.now() + 15 * 86_400_000);
  await page.reload();
  await expect(reminder).toBeVisible();
  await fits(page);
  const file = page.waitForEvent("download");
  await reminder.getByRole("button", { name: "Download" }).click();
  await file;
  await expect(reminder).toHaveCount(0);
});

test("brings a deleted workout back with its sets", async ({ page }) => {
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  const first = page.locator("details").first();
  await first.locator("summary").click();
  const sets = await first.locator("ol").innerText();
  await first.getByRole("button", { name: "Delete workout" }).click();
  await first.getByRole("button", { name: "Delete it" }).click();
  await tab(page, "More");
  await page.getByRole("button", { name: /^Recently Deleted/ }).click();
  await fits(page);
  await page.getByRole("button", { name: /^Bring back/ }).click();
  await expect(page.getByText("Nothing is deleted.")).toBeVisible();
  await tab(page, "Workout");
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  await first.locator("summary").click();
  await expect(first.locator("ol")).toHaveText(sets.replace(/\n+/g, ""), { useInnerText: false });
});

test("keeps age, height, level and weigh-in days in the profile", async ({ page }) => {
  const open = (name: RegExp) => page.getByRole("button", { name }).click();
  const save = () => page.getByRole("button", { name: "Save", exact: true }).click();
  await tab(page, "More");
  await open(/^Manage Profile/);
  await open(/^Age/);
  const now = new Date();
  await page.getByLabel("Date of birth").fill(`${now.getFullYear() - 30}-01-01`);
  await save();
  await expect(page.getByRole("button", { name: "Age 30" })).toBeVisible();
  await open(/^Height/);
  await page.getByLabel("Height (feet)").fill("5");
  await page.getByLabel("Inches").fill("13");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByLabel("Inches").fill("9");
  await save();
  await expect(page.getByRole("button", { name: "Height 5 ft 9 in" })).toBeVisible();
  await open(/^Fitness Level/);
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await expect(page.getByRole("button", { name: "Fitness Level Advanced" })).toBeVisible();
  await open(/^Weigh-In Days/);
  await fits(page);
  for (const d of await page.getByRole("group", { name: "Weigh-in days" }).getByRole("button").all()) await d.click();
  await expect(page.getByRole("button", { name: "Weigh-In Days Every day" })).toBeVisible();
  // A demo weigh-in may already be there for today.
  const weight = page.getByRole("button", { name: /^Weight/ });
  await expect(weight).toContainText("lbs");
  await tab(page, "Dashboard");
  await page.getByRole("button", { name: "See all: Bodyweight" }).click();
  for (let n = await page.getByRole("button", { name: /^Delete weigh-in/ }).count(); n > 0; n--) await page.getByRole("button", { name: /^Delete weigh-in/ }).first().click();
  await tab(page, "Workout");
  const reminder = page.getByRole("region", { name: "Weigh-in reminder" });
  await reminder.getByRole("button", { name: "Weigh In" }).click();
  await page.getByLabel("Weight (lb)").fill("180");
  await page.getByRole("button", { name: "Log weight" }).click();
  await expect(reminder).toHaveCount(0);
  await tab(page, "More");
  await open(/^Manage Profile/);
  await expect(weight).toContainText("180 lbs");
});

test("asks for the basics once, after the first sign-in", async ({ page }) => {
  const forget = async (how: "gone" | "deleted") => {
    await page.evaluate(async (how) => {
      const store = JSON.parse(localStorage.getItem("demo-cloud-8")!);
      store.records = store.records.filter((r: { id: string }) => (how === "deleted" || r.id !== "setting:profile") && !r.id.startsWith("weigh"));
      for (const r of store.records) if (r.id === "setting:profile") r.deleted = true;
      localStorage.setItem("demo-cloud-8", JSON.stringify(store));
      for (const d of await indexedDB.databases()) indexedDB.deleteDatabase(d.name!);
    }, how);
    await page.reload();
    await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  };
  await forget("gone");
  await fits(page);
  await page.getByLabel("Name your partner sees").fill("Robin");
  await page.getByLabel("Date of birth").fill(`${new Date().getFullYear() - 1}-01-01`);
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
  await page.getByLabel("Date of birth").fill(`${new Date().getFullYear() - 30}-01-01`);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Height (feet)").fill("6");
  await page.getByLabel("Inches").fill("1");
  await page.getByLabel("Weight (lb)").fill("191.5");
  await page.getByRole("button", { name: "Beginner" }).click();
  await fits(page);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Lose Fat" }).click();
  await page.getByRole("group", { name: "Workouts a week" }).getByRole("button", { name: "5" }).click();
  await fits(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("You: 0 of 5 workouts")).toBeVisible();
  await tab(page, "More");
  await page.getByRole("button", { name: /^Manage Profile/ }).click();
  for (const row of ["Name Robin", "Workouts a Week 5", "Age 30", "Height 6 ft 1 in", "Weight 191.5 lbs", "Fitness Level Beginner", "Main Goal Lose Fat"]) await expect(page.getByRole("button", { name: row })).toBeVisible();
  await expect(page.getByRole("status").first()).toHaveText("Synced");
  await page.reload();
  await expect(page.getByRole("button", { name: "Start Day 1" })).toBeVisible();

  await forget("deleted");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("button", { name: "Start Day 1" })).toBeVisible();
});

test("says so in plain words when the phone is out of storage, and saves once there is space", async ({ page }) => {
  page.removeAllListeners("pageerror"); // the failed save is the point here
  await page.getByRole("button", { name: "Start Day 1" }).click();
  await page.getByLabel("Set 1 weight").first().fill("40");
  await page.getByLabel("Set 1 reps").first().fill("8");
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.put;
    const full = window as unknown as { free: () => void };
    IDBObjectStore.prototype.put = () => { throw new DOMException("no space", "QuotaExceededError"); };
    full.free = () => { IDBObjectStore.prototype.put = real; };
  });
  const tick = page.getByRole("button", { name: "Set 1 done" }).first();
  await tick.click();
  // The message under the set itself: the one on top can come from another save, before this tap is done.
  await expect(page.locator(".logger li").getByRole("alert")).toContainText("Your phone is out of storage");
  await expect(tick).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => (window as unknown as { free: () => void }).free());
  await tick.click();
  await expect(tick).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(tick).toHaveAttribute("aria-pressed", "true");
});

test("corrects a logged set, during a workout and afterwards", async ({ page }) => {
  await page.getByRole("button", { name: "Start Day 1" }).click();
  const card = page.getByRole("region", { name: "Incline Dumbbell Press" });
  await card.getByLabel("Set 3 weight").fill("60");
  await card.getByLabel("Set 3 reps").fill("8");
  await card.getByRole("button", { name: "Set 3 done" }).click();
  await expect(card.getByRole("button", { name: "Set 3 done" })).toHaveAttribute("aria-pressed", "true");
  await card.getByLabel("Set 3 weight").fill("");
  await card.getByLabel("Set 3 weight").blur();
  await expect(card.getByLabel("Set 3 weight")).toHaveValue("60");
  await card.getByLabel("Set 3 weight").fill("65");
  await card.getByLabel("Set 3 reps").fill("7");
  await card.getByLabel("Set 3 reps").blur();
  await expect(card.getByLabel("Set 3 weight")).toHaveValue("65");
  await expect(card.getByRole("button", { name: "Set 3 done" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  const log = page.locator("details").first();
  await log.locator("summary").click();
  await expect(log.locator("ol")).toContainText("65 lb × 7");
  await log.getByRole("button", { name: "Edit sets" }).click();
  await fits(page);
  await log.getByLabel("Set 1 weight").fill("70");
  await log.getByLabel("Set 1 reps").fill("");
  await log.getByRole("button", { name: "Save changes" }).click();
  await expect(log.getByRole("alert")).toContainText("whole number");
  await log.getByLabel("Set 1 reps").fill("9");
  await log.getByRole("button", { name: "Save changes" }).click();
  await expect(log.locator("ol")).toContainText("70 lb × 9");
  await page.reload();
  await page.getByRole("button", { name: /Workout Logs/ }).click();
  await log.locator("summary").click();
  await expect(log.locator("ol")).toContainText("70 lb × 9");
});
