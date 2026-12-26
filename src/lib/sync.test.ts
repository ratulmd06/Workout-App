import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { type Day, setOwnPrograms } from "../data/programs";
import type { Cloud, CloudRecord, CloudSet, CloudWorkout } from "./cloud";
import { LocalDb } from "./db";
import { active, discardWorkout, editSet, finishWorkout, history, markOff, moveRest, type Plan, type Rest, restLeft, startWorkout, tickSet, untickSet } from "./session";
import { all, between, onDay, type Rec, remove, save, setSetting, setting } from "./records";
import { finishedInPlan, noteFinishedProgram } from "./plan";
import { addSet, correctSet, deleteWorkout, rearrange, removeSet, swapExercise } from "./session";
import { makeBackup, restoreBackup } from "./backup";
import { findDraft, resumeDraft, saveDraft } from "./draft";
import { goodRecord } from "./check";
import { detailsId, saveOldDetails } from "./details";
import { exerciseInUse, looseRoutines, ownPrograms, reorder, REST, saveProgram, toProgram } from "./ownPrograms";
import { endPlan, nextUp, startPlan } from "./plan";
import { moveSeries } from "./series";
import { changeToday, forToday } from "./today";
import { sync, unsent } from "./sync";
import { bringBack, recentlyDeleted } from "./deleted";

class FakeCloud implements Cloud {
  readonly demo = true;
  workouts = new Map<string, CloudWorkout>();
  sets = new Map<string, CloudSet>();
  failSets = false;
  badId = "";
  duringPush: (() => Promise<void>) | null = null;
  private tick = Date.now();
  private at() { return new Date((this.tick += 1000)).toISOString(); }
  async signIn() { return "a"; }
  async signOut() {}
  async changePassword() {}
  async email() { return null; }
  async needsSignIn() { return false; }
  async userId() { return "a"; }
  async pushWorkouts(rows: CloudWorkout[]) {
    for (const r of rows) if (!(this.workouts.get(r.id)! && this.workouts.get(r.id)!.updated_at > r.updated_at)) this.workouts.set(r.id, { ...r, synced_at: this.at() });
    await this.duringPush?.();
  }
  async pushSets(rows: CloudSet[]) {
    if (this.failSets) throw new Error("connection lost");
    for (const r of rows) { if (!this.workouts.has(r.workout_id)) throw new Error("no such workout"); this.sets.set(r.id, { ...r, synced_at: this.at() }); }
  }
  async pullWorkouts(since: string) { return [...this.workouts.values()].filter((r) => r.synced_at! > since); }
  async pullSets(since: string) { return [...this.sets.values()].filter((r) => r.synced_at! > since); }
  records = new Map<string, CloudRecord>();
  async pushRecords(rows: CloudRecord[]) {
    if (rows.some((r) => r.id === this.badId)) throw Object.assign(new Error("rejected"), { code: "23514" });
    for (const r of rows) this.records.set(r.id, { ...r, synced_at: this.at() }); }
  async pullRecords(since: string) { return [...this.records.values()].filter((r) => r.synced_at! > since); }
  async me() { return { name: "Alex", goal: 4 }; }
  async setName() {}
  async setGoal() {}
  async sharedWeeks() { return []; }
  async partnerName() { return "Sam"; }
}

const day: Day = { id: "push_a", title: "Push A", exercises: ["incline_db", "cable_fly", "pushdown"].map((exerciseId, i) => ({
  series: "ABC"[i], exerciseId, tempo: "3-0-1-0", sets: Array.from({ length: 4 }, (_, n) => ({ type: i === 0 && n === 0 ? "WRM" : "WRK", reps: [8, 10], rest: 90 })),
})) };
let n = 0;
let db: LocalDb;
let cloud: FakeCloud;
beforeEach(() => { db = new LocalDb(`t${n++}`); cloud = new FakeCloud(); });

async function logged(ticks = 2) {
  const id = await startWorkout(db, day, "ppl", "lb");
  const sets = await db.sets.where("workout_id").equals(id).sortBy("position");
  for (const s of sets.slice(0, ticks)) await tickSet(db, s.id, 8, 100);
  return { id, sets };
}

describe("logging", () => {
  it("survives closing the app mid-workout, with typed but unticked values", async () => {
    const { id, sets } = await logged();
    await editSet(db, sets[2].id, { weight: 110 });
    const name = db.name.replace("workout-", "");
    db.close();
    db = new LocalDb(name);
    expect((await active(db))?.id).toBe(id);
    expect((await db.sets.get(sets[2].id))?.weight).toBe(110);
    expect(await db.sets.filter((s) => s.done_at !== null).count()).toBe(2);
  });
  it("never opens a second workout", async () => {
    const [a, b] = await Promise.all([startWorkout(db, day, "ppl", "lb"), startWorkout(db, day, "ppl", "lb")]);
    expect(a).toBe(b);
    expect(await db.workouts.count()).toBe(1);
  });
  it("saves ticked sets only, and refuses an empty workout", async () => {
    const { id } = await logged(0);
    await expect(finishWorkout(db, id)).rejects.toThrow("at least one set");
    const sets = await db.sets.toArray();
    await tickSet(db, sets[0].id, 8, 100);
    await finishWorkout(db, id);
    expect(await db.sets.count()).toBe(1);
  });
  it("leaves warm-ups out of records", async () => {
    const { sets } = await logged(0);
    expect(sets[0].set_type).toBe("WRM");
    expect(await tickSet(db, sets[0].id, 10, 200)).toEqual([]);
    expect(await tickSet(db, sets[1].id, 8, 100)).toEqual(["Estimated 1RM", "Heaviest lift"]);
    expect(await tickSet(db, sets[2].id, 8, 100)).toEqual([]);
    expect(await history(db, sets[1].exercise_id)).toHaveLength(2);
  });
  it("rejects impossible numbers", async () => {
    const { sets } = await logged(0);
    await expect(tickSet(db, sets[0].id, 1.5, 100)).rejects.toThrow("whole number");
    await expect(tickSet(db, sets[0].id, 5, Number.NaN)).rejects.toThrow("Weight");
    await expect(tickSet(db, sets[0].id, 5, -1)).rejects.toThrow("Weight");
  });
  it("won't discard a finished workout", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    await expect(discardWorkout(db, id)).rejects.toThrow();
  });
});

describe("correcting a logged set", () => {
  it("changes the numbers in an open workout and keeps the set logged", async () => {
    const { sets } = await logged();
    const before = await db.sets.get(sets[1].id);
    await correctSet(db, sets[1].id, 6, 105.5);
    expect(await db.sets.get(sets[1].id)).toMatchObject({ reps: 6, weight: 105.5, done_at: before!.done_at });
    expect((await history(db, "incline_db")).at(-1)).toMatchObject({ reps: 6, weight: 105.5 });
  });
  it("changes a set in an old workout, on every phone, and touches nothing else", async () => {
    const { id, sets } = await logged();
    await finishWorkout(db, id);
    await sync(db, cloud);
    const others = [...cloud.sets.values()].filter((s) => s.id !== sets[1].id).map((s) => ({ ...s }));
    await correctSet(db, sets[1].id, 5, 90);
    await sync(db, cloud);
    expect(cloud.sets.get(sets[1].id)).toMatchObject({ reps: 5, weight: 90, deleted: false });
    expect([...cloud.sets.values()].filter((s) => s.id !== sets[1].id)).toEqual(others);
    const phone = new LocalDb(`t${n++}`);
    await sync(phone, cloud);
    expect(await phone.sets.get(sets[1].id)).toMatchObject({ reps: 5, weight: 90 });
  });
  it("keeps what was saved when the new numbers are impossible", async () => {
    const { sets } = await logged();
    await expect(correctSet(db, sets[0].id, 1.5, 100)).rejects.toThrow("whole number");
    await expect(correctSet(db, sets[0].id, NaN, 100)).rejects.toThrow("whole number");
    await expect(correctSet(db, sets[0].id, 8, 9000)).rejects.toThrow("between 0 and 5000");
    expect(await db.sets.get(sets[0].id)).toMatchObject({ reps: 8, weight: 100 });
  });
});

describe("rest timer", () => {
  it("is worked out from the clock, however long the app was away", async () => {
    const { sets } = await logged(0);
    const t = Date.now();
    await tickSet(db, sets[1].id, 8, 100, t);
    const rest = await db.get<Rest | null>("rest", null);
    expect(restLeft(rest, t)).toBe(sets[1].rest);
    expect(restLeft(rest, t + 40_000)).toBe(sets[1].rest - 40);
    expect(restLeft(rest, t + 3_600_000)).toBe(0);
    await moveRest(db, 15);
    expect(restLeft(await db.get<Rest | null>("rest", null), t)).toBe(sets[1].rest + 15);
    await untickSet(db, sets[1].id);
    expect(await db.get("rest", null)).toBeNull();
  });
});

describe("sync", () => {
  it("keeps an unfinished workout on the phone", async () => {
    await logged();
    await sync(db, cloud);
    expect(cloud.workouts.size).toBe(0);
    expect(cloud.sets.size).toBe(0);
  });
  it("restores everything on a new phone", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    await sync(db, cloud);
    const other = new LocalDb(`other${n}`);
    await sync(other, cloud);
    expect((await other.workouts.get(id))?.title).toBe(day.title);
    expect(await other.sets.count()).toBe(2);
    expect(await other.sets.where("dirty").equals(1).count()).toBe(0);
  });
  it("finishes a half-sent workout later, without doubles", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    cloud.failSets = true;
    await expect(sync(db, cloud)).rejects.toThrow("connection lost");
    expect(await db.sets.where("dirty").equals(1).count()).toBe(2);
    cloud.failSets = false;
    await sync(db, cloud);
    await sync(db, cloud);
    expect(cloud.workouts.size).toBe(1);
    expect(cloud.sets.size).toBe(2);
  });
  it("resends a row edited while it was being sent", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    cloud.duringPush = async () => {
      cloud.duringPush = null;
      await db.workouts.update(id, { title: "Renamed", updated_at: new Date(Date.now() + 5000).toISOString(), dirty: 1 });
    };
    await sync(db, cloud);
    expect((await db.workouts.get(id))?.dirty).toBe(1);
    await sync(db, cloud);
    expect(cloud.workouts.get(id)?.title).toBe("Renamed");
  });
  it("is not held back by one row the server refuses", async () => {
    const bad = await save(db, "food", food, "2026-12-24");
    const good = await save(db, "food", food, "2026-12-24");
    cloud.badId = bad;
    await expect(sync(db, cloud)).rejects.toThrow("rejected");
    expect((await db.records.get(good))?.dirty).toBe(0);
    expect((await db.records.get(bad))?.dirty).toBe(1);
    expect(cloud.records.has(good)).toBe(true);
  });
  it("carries deletions to another phone", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    const f = await save(db, "food", food, "2026-12-24");
    await sync(db, cloud);
    const other = new LocalDb(`del${n}`);
    await sync(other, cloud);
    expect(await onDay(other, "food", "2026-12-24")).toHaveLength(1);
    await remove(db, f);
    await deleteWorkout(db, id);
    await new Promise((r) => setTimeout(r, 5));
    await sync(db, cloud);
    await sync(other, cloud);
    expect(await onDay(other, "food", "2026-12-24")).toHaveLength(0);
    expect((await other.workouts.get(id))?.deleted).toBe(true);
    expect(await history(other, "bench")).toHaveLength(0);
  });
});

const food = { name: "Egg", serving: "1 large", qty: 1, hour: 8, kcal: 72, protein: 6, carbs: 0, fat: 5 };

describe("records", () => {
  it("finds entries by day and keeps kinds apart", async () => {
    await save(db, "food", food, "2026-12-23");
    await save(db, "food", food, "2026-12-24");
    await save(db, "weigh", { weight: 180, unit: "lb", at: "2026-12-24T12:00:00Z" }, "2026-12-24");
    expect(await onDay(db, "food", "2026-12-24")).toHaveLength(1);
    expect(await between(db, "food", "2026-12-01", "2026-12-31")).toHaveLength(2);
    expect(await all(db, "weigh")).toHaveLength(1);
  });
  it("replaces a setting instead of adding a second one", async () => {
    await setSetting(db, "unit", "lb");
    await setSetting(db, "unit", "kg");
    expect(await setting(db, "unit", "lb")).toBe("kg");
    expect(await db.records.count()).toBe(1);
  });
});

describe("changing an open workout", () => {
  it("adds, removes and swaps without touching logged sets", async () => {
    const { id, sets } = await logged(2);
    await addSet(db, sets[1]);
    const rows = await db.sets.where("workout_id").equals(id).sortBy("position");
    expect(rows).toHaveLength(sets.length + 1);
    expect(new Set(rows.map((r) => r.position)).size).toBe(rows.length);
    expect(rows[2].done_at).toBeNull();
    await removeSet(db, sets[0].id);
    expect(await db.sets.get(sets[0].id)).toBeDefined();
    const ids = rows.filter((r) => r.exercise_id === sets[0].exercise_id).map((r) => r.id);
    await swapExercise(db, ids, "dip");
    expect((await db.sets.get(sets[0].id))?.exercise_id).toBe(sets[0].exercise_id);
    expect((await db.sets.get(rows[2].id))?.exercise_id).toBe("dip");
  });
  it("notes a finished program once", async () => {
    setOwnPrograms([toProgram("short", { name: "Short", rounds: 6, days: ["r", REST, "r", "r"] }, [{ id: "r", data: { title: day.title, exercises: day.exercises } } as Rec<"routine">])!]);
    await setSetting(db, "plan", { programId: "short", level: "Beginner", startedOn: "2026-01-01T00:00:00.000Z" });
    const at = "2026-02-01T10:00:00.000Z";
    await db.workouts.bulkAdd(Array.from({ length: 18 }, (_, i) => ({ id: `w${i}`, title: "x", program_id: "short", day_id: "upper", started_at: at, finished_at: at, local_date: "2026-02-01", deleted: false, updated_at: at, dirty: 0 as const })));
    expect(await finishedInPlan(db, { programId: "short", level: "Beginner", startedOn: "2026-01-01T00:00:00.000Z" })).toBe(18);
    await noteFinishedProgram(db);
    await noteFinishedProgram(db);
    expect(await setting<string[]>(db, "finishedPrograms", [])).toHaveLength(1);
  });
});

describe("never losing data", () => {
  it("brings an unfinished workout back on a new phone", async () => {
    const { id, sets } = await logged(3);
    await saveDraft(db);
    await sync(db, cloud);
    const fresh = new LocalDb(`fresh${n}`);
    await sync(fresh, cloud);
    const draft = await findDraft(fresh);
    expect(draft?.sets.filter((s) => s.done_at)).toHaveLength(3);
    await resumeDraft(fresh, draft!);
    expect((await active(fresh))?.id).toBe(id);
    expect(await fresh.sets.count()).toBe(sets.length);
    await finishWorkout(fresh, id);
    expect(await findDraft(fresh)).toBeNull();
    await sync(fresh, cloud);
    expect(cloud.sets.size).toBe(3);
    await sync(db, cloud);
    expect(await active(db)).toBeUndefined();
  });
  it("clears the copy when a workout is finished or discarded", async () => {
    const { id } = await logged(1);
    await saveDraft(db);
    await discardWorkout(db, id);
    expect(await findDraft(db)).toBeNull();
    await saveDraft(db);
    expect(await findDraft(db)).toBeNull();
  });
  it("rebuilds an empty phone from a backup file, and sends it on", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    await save(db, "food", food, "2026-12-24");
    const text = await makeBackup(db);
    const empty = new LocalDb(`empty${n}`);
    await expect(restoreBackup(empty, text)).rejects.toThrow("different account");
    const own = JSON.stringify({ ...JSON.parse(text), owner: empty.name });
    expect((await restoreBackup(empty, own)).added).toBeGreaterThan(3);
    expect((await restoreBackup(empty, own)).added).toBe(0);
    await sync(empty, cloud);
    expect(cloud.workouts.size).toBe(1);
    await expect(restoreBackup(empty, "{}")).rejects.toThrow("isn't a backup");
    await expect(restoreBackup(empty, "hello")).rejects.toThrow("isn't a backup");
  });
});

describe("damaged entries and dropped connections", () => {
  it("keeps counting sets that didn't get through", async () => {
    const { id } = await logged();
    await finishWorkout(db, id);
    cloud.failSets = true;
    await expect(sync(db, cloud)).rejects.toThrow("connection lost");
    expect(await unsent(db)).toBeGreaterThanOrEqual(2);
    cloud.failSets = false;
    await sync(db, cloud);
    expect(await unsent(db)).toBe(0);
    await logged();
    expect(await unsent(db)).toBe(0);
  });
  it("leaves out damaged entries from a file and from the cloud", async () => {
    const bad = { id: "z", kind: "weigh" as const, day: "2026-12-24", deleted: false, updated_at: "2026-12-24T00:00:00.000Z" };
    expect(await restoreBackup(db, JSON.stringify({ workouts: [], sets: [], records: [bad] }))).toEqual({ added: 0, damaged: 1 });
    await cloud.pushRecords([{ ...bad, data: {} } as CloudRecord]);
    await sync(db, cloud);
    expect(await db.records.get("z")).toBeUndefined();
  });
  it("accepts everything the app itself saves", async () => {
    const { id } = await logged();
    await saveDraft(db);
    await finishWorkout(db, id);
    await save(db, "food", food, "2026-12-24");
    await save(db, "savedFood", { ...food, items: [food] });
    await save(db, "weigh", { weight: 180, unit: "lb", at: new Date().toISOString() }, "2026-12-24");
    await save(db, "routine", { title: "Mine", exercises: day.exercises });
    await saveProgram(db, { name: "Mine", rounds: 2, days: [REST] });
    await setSetting(db, "plan", null);
    for (const r of await db.records.toArray()) expect(goodRecord(r), r.id).toBe(true);
  });
  it("brings targets, rest, tempo and series back on a new phone", async () => {
    const { id, sets } = await logged();
    await finishWorkout(db, id);
    await db.records.delete(detailsId(id)); // as if finished on the old version
    await saveOldDetails(db);
    await sync(db, cloud);
    const fresh = new LocalDb(`details${n}`);
    await sync(fresh, cloud);
    const pick = ({ series, target, rest, tempo }: typeof sets[number]) => ({ series, target, rest, tempo });
    expect(pick((await fresh.sets.get(sets[0].id))!)).toEqual(pick(sets[0]));
    await deleteWorkout(fresh, id);
    expect((await fresh.records.get(detailsId(id)))!.deleted).toBe(true);
  });
});

describe("own programs", () => {
  it("runs through the days in order and reaches a new phone", async () => {
    const a = await save(db, "routine", { title: "One", exercises: day.exercises });
    const b = await save(db, "routine", { title: "Two", exercises: day.exercises });
    await saveProgram(db, { name: "Mine", rounds: 2, days: [a, REST, b, a] });
    await sync(db, cloud);
    const fresh = new LocalDb(`own${n}`);
    await sync(fresh, cloud);
    const [own] = await ownPrograms(fresh);
    const p = toProgram(own.id, own, await all(fresh, "routine"))!;
    expect(Array.from({ length: 6 }, (_, i) => nextUp(p, i).day.title)).toEqual(["One", "Two", "One", "One", "Two", "One"]);
    expect(nextUp(p, 3).number).toBe(5);
    expect(nextUp(p, 6).done).toBe(true);
    expect((await looseRoutines(fresh)).map((r) => r.data.title)).toEqual([]);
    expect(await exerciseInUse(fresh, day.exercises[0].exerciseId)).toBe(true);
    expect(toProgram(own.id, own, [])).toBeNull();
  });
});

it("keeps phases, a new order and a phase restart in step", async () => {
  const a = await save(db, "routine", { title: "One", exercises: day.exercises });
  const b = await save(db, "routine", { title: "Two", exercises: day.exercises });
  const id = await saveProgram(db, { name: "Mine", level: "Intermediate", about: "Mine alone", group: "Physique", rounds: 4, days: [a, b, REST, b, REST], later: [{ rounds: 3, days: [b, REST] }] });
  const load = async () => toProgram(id, (await ownPrograms(db))[0], await all(db, "routine"))!;
  let p = await load();
  expect(p.phases.map((x) => [x.name, x.weeks, x.schedule.length])).toEqual([["Phase 1", [1, 3], 20], ["Phase 2", [4, 4], 6]]);
  expect([nextUp(p, 1).number, nextUp(p, 3).number, nextUp(p, 3).week]).toEqual([2, 6, 1]);
  expect(nextUp(p, 12)).toMatchObject({ number: 1, week: 4, done: false });
  expect(nextUp(p, 15).done).toBe(true);

  await reorder(db, id, 0, [b, a, ...p.phases[0].schedule.slice(2)]);
  p = await load();
  expect(nextUp(p, 0).day.title).toBe("Two");
  expect(p.phases[1].schedule).toHaveLength(6);
  expect([p.level, p.about, (await ownPrograms(db))[0].group]).toEqual(["Intermediate", "Mine alone", "Physique"]);
  await reorder(db, id, 0);
  expect(nextUp(await load(), 0).day.title).toBe("One");

  await startPlan(db, p, p.phases[1]);
  const plan = (await setting<Plan | null>(db, "plan", null))!;
  expect(nextUp(p, await finishedInPlan(db, plan))).toMatchObject({ number: 1, week: 4 });
  await markOff(db, p.phases[1].days[0], id);
  expect(nextUp(p, await finishedInPlan(db, plan)).number).toBe(3);
  await new Promise((r) => setTimeout(r, 5)); // nobody finishes a workout and restarts in the same millisecond
  await startPlan(db, p);
  expect(nextUp(p, await finishedInPlan(db, (await setting<Plan | null>(db, "plan", null))!)).number).toBe(1);
  expect((await db.records.toArray()).every(goodRecord)).toBe(true);
});

it("a later edit wins even if the other phone's clock runs ahead", async () => {
  await setSetting(db, "unit", "kg");
  const ahead = new Date(Date.now() + 3_600_000).toISOString();
  await db.records.update("setting:unit", { updated_at: ahead, dirty: 0 });
  await setSetting(db, "unit", "lb");
  expect((await db.records.get("setting:unit"))!.updated_at > ahead).toBe(true);
  await remove(db, "setting:unit");
  expect(await setting(db, "unit", "gone")).toBe("gone");
});

describe("changes for today", () => {
  it("moves a series and renames the rest, with supersets kept together", () => {
    const items = ["A", "B1", "B2", "C"].map((series, i) => ({ series, n: i }));
    expect(moveSeries(items, 1, 0).map((x) => `${x.series}:${x.n}`)).toEqual(["A1:1", "A2:2", "B:0", "C:3"]);
  });
  it("starts the changed workout today and the written one tomorrow", async () => {
    await changeToday(db, day.id, moveSeries(day.exercises, 2, 0).map((e, i) => (i ? e : { ...e, note: "Rope" })));
    expect(goodRecord(await db.records.get("setting:todayChanges"))).toBe(true);
    const id = await startWorkout(db, day, null, "lb");
    const sets = await db.sets.where("workout_id").equals(id).sortBy("position");
    expect([sets[0].exercise_id, sets[0].series, sets[0].note, sets[1].note]).toEqual(["pushdown", "A", "Rope", undefined]);
    await setSetting(db, "todayChanges", { date: "2020-01-01", days: { [day.id]: [] } });
    expect(await forToday(db, day)).toEqual({ day, changed: false });
  });
  it("rearranges an open workout and keeps what was logged", async () => {
    const id = await startWorkout(db, day, null, "lb");
    const first = (await db.sets.where("workout_id").equals(id).sortBy("position"))[0];
    await tickSet(db, first.id, 8, 100);
    await rearrange(db, id, 0, 2);
    const sets = await db.sets.where("workout_id").equals(id).sortBy("position");
    expect(sets.map((s) => s.position)).toEqual(sets.map((_, i) => i));
    expect([...new Set(sets.map((s) => `${s.series} ${s.exercise_id}`))]).toEqual(["A cable_fly", "B pushdown", "C incline_db"]);
    expect(await db.sets.get(first.id)).toMatchObject({ weight: 100, reps: 8, position: 8 });
  });
  it("ends a program and keeps its workouts", async () => {
    await setSetting(db, "plan", { programId: "p", level: "", startedOn: new Date(0).toISOString() } satisfies Plan);
    await markOff(db, day, "p");
    await endPlan(db);
    expect(await setting(db, "plan", "none")).toBeNull();
    expect(await db.workouts.filter((w) => !w.deleted && w.finished_at !== null).count()).toBe(1);
  });
});

it("brings back what was deleted, on every phone", async () => {
  const cloud = new FakeCloud(), other = new LocalDb(`other-${crypto.randomUUID()}`);
  const id = await startWorkout(db, day, null, "lb");
  const first = (await db.sets.where("workout_id").equals(id).sortBy("position"))[0];
  await tickSet(db, first.id, 8, 100);
  await finishWorkout(db, id);
  const own = await save(db, "routine", { title: "Mine", exercises: day.exercises });
  await sync(db, cloud);
  await deleteWorkout(db, id);
  await remove(db, own);
  await sync(db, cloud);
  await sync(other, cloud);
  expect((await recentlyDeleted(other)).map((x) => x.name).sort()).toEqual(["Mine", day.title].sort());
  for (const x of await recentlyDeleted(other)) await bringBack(other, x);
  await sync(other, cloud);
  await sync(db, cloud);
  expect(await recentlyDeleted(db)).toEqual([]);
  expect(await db.sets.get(first.id)).toMatchObject({ deleted: false, weight: 100, reps: 8 });
  expect((await db.records.get(detailsId(id)))!.deleted).toBe(false);
});
