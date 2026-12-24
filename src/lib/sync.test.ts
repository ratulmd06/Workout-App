import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { PROGRAMS } from "../data/programs";
import type { Cloud, CloudRecord, CloudSet, CloudWorkout } from "./cloud";
import { LocalDb } from "./db";
import { active, discardWorkout, editSet, finishWorkout, history, moveRest, type Rest, restLeft, startWorkout, tickSet, untickSet } from "./session";
import { sync } from "./sync";

class FakeCloud implements Cloud {
  readonly demo = true;
  workouts = new Map<string, CloudWorkout>();
  sets = new Map<string, CloudSet>();
  failSets = false;
  duringPush: (() => Promise<void>) | null = null;
  private tick = Date.now();
  private at() { return new Date((this.tick += 1000)).toISOString(); }
  async signIn() { return "a"; }
  async signOut() {}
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
  async pushRecords(rows: CloudRecord[]) { for (const r of rows) this.records.set(r.id, { ...r, synced_at: this.at() }); }
  async pullRecords(since: string) { return [...this.records.values()].filter((r) => r.synced_at! > since); }
  async me() { return { name: "Alex", goal: 4 }; }
  async setName() {}
  async setGoal() {}
  async sharedWeeks() { return []; }
  async partnerName() { return "Sam"; }
}

const day = PROGRAMS[0].phases.Beginner[0].days[0];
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
});
