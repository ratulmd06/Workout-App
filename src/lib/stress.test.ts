import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import type { Day } from "../data/programs";
import { makeBackup, restoreBackup } from "./backup";
import type { Cloud, CloudRecord, CloudSet, CloudWorkout } from "./cloud";
import { LocalDb } from "./db";
import { bringBack, recentlyDeleted } from "./deleted";
import { saveDraft } from "./draft";
import { save } from "./records";
import { active, addSet, deleteWorkout, finishWorkout, noteOn, rearrange, startWorkout, swapExercise, tickSet, untickSet } from "./session";
import { sync, unsent } from "./sync";

/** The same random numbers every time, so a failure can be repeated. */
function dice(seed: number) {
  const next = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { chance: (p: number) => next() < p, pick: <T>(list: T[]): T => list[Math.floor(next() * list.length)], upTo: (n: number) => Math.floor(next() * n) };
}

/** Behaves like the real database, on a connection that can drop before or after the server has saved. */
class ShakyCloud implements Cloud {
  readonly demo = true;
  bad = 0;
  roll = dice(1);
  tables = { workouts: new Map<string, CloudWorkout>(), sets: new Map<string, CloudSet>(), records: new Map<string, CloudRecord>() };
  private tick = Date.now();
  private async write(name: keyof ShakyCloud["tables"], rows: (CloudWorkout | CloudSet | CloudRecord)[]) {
    if (this.roll.chance(this.bad)) throw new Error("connection lost before saving");
    const table = this.tables[name] as Map<string, CloudWorkout | CloudSet | CloudRecord>;
    for (const r of rows) {
      if (name === "sets" && !this.tables.workouts.has((r as CloudSet).workout_id)) throw Object.assign(new Error("no such workout"), { code: "23503" });
      const old = table.get(r.id);
      if (!old || r.updated_at >= old.updated_at) table.set(r.id, { ...r, synced_at: new Date((this.tick += 5)).toISOString() });
    }
    if (this.roll.chance(this.bad)) throw new Error("connection lost after saving");
  }
  private async read<T extends { synced_at?: string }>(table: Map<string, T>, since: string) {
    if (this.roll.chance(this.bad)) throw new Error("connection lost");
    return [...table.values()].filter((r) => r.synced_at! > since).map((r) => ({ ...r }));
  }
  pushWorkouts(rows: CloudWorkout[]) { return this.write("workouts", rows); }
  pushSets(rows: CloudSet[]) { return this.write("sets", rows); }
  pushRecords(rows: CloudRecord[]) { return this.write("records", rows); }
  pullWorkouts(since: string) { return this.read(this.tables.workouts, since); }
  pullSets(since: string) { return this.read(this.tables.sets, since); }
  pullRecords(since: string) { return this.read(this.tables.records, since); }
  async signIn() { return "a"; }
  async signOut() {}
  async changePassword() {}
  async email() { return null; }
  async needsSignIn() { return false; }
  async userId() { return "a"; }
  async me() { return { name: "Alex", goal: 4 }; }
  async setName() {}
  async setGoal() {}
  async sharedWeeks() { return []; }
  async partnerName() { return "Sam"; }
}

const day: Day = { id: "d", title: "Push", exercises: ["incline_db", "cable_fly", "pushdown"].map((exerciseId, i) => ({
  series: "ABC"[i], exerciseId, tempo: "3-0-1-0", sets: Array.from({ length: 3 }, () => ({ type: "WRK" as const, reps: [8, 10] as [number, number], rest: 90 })),
})) };

const settled = async (db: LocalDb) => ({
  workouts: (await db.workouts.toArray()).filter((w) => w.finished_at).map((w) => [w.id, w.deleted, w.title]).sort(),
  sets: (await db.sets.toArray()).filter((s) => s.done_at).map((s) => [s.id, s.deleted, s.reps, s.weight, s.position, s.series, s.exercise_id, s.note ?? ""]).sort(),
  records: (await db.records.toArray()).filter((r) => r.id !== "setting:openWorkout").map((r) => [r.id, r.deleted, JSON.stringify(r.data)]).sort(),
});

describe("stress", () => {
  it("loses nothing on two phones with a bad connection and sudden closes", async () => {
    for (let seed = 1; seed <= Number(import.meta.env.VITE_STRESS ?? 60); seed++) {
      const roll = dice(seed), cloud = new ShakyCloud();
      cloud.roll = roll; cloud.bad = 0.35;
      const names = [`s${seed}-a`, `s${seed}-b`], phones = names.map((n) => new LocalDb(n));
      /** What the person saw saved: every finished set, with its last values. */
      const wanted = new Map<string, { reps: number; weight: number }>(), open = [new Map<string, { reps: number; weight: number }>(), new Map<string, { reps: number; weight: number }>()];
      const gone = new Set<string>();
      for (let i = 0; i < 90; i++) {
        const at = roll.upTo(2), db = phones[at], now = await active(db);
        const act = roll.upTo(14);
        if (act < 3) await sync(db, cloud).catch(() => {});
        else if (act === 3) { const closing = sync(db, cloud).catch(() => {}); db.close(); await closing; phones[at] = new LocalDb(names[at]); }
        else if (act === 4) await save(db, "weigh", { weight: 150 + i, unit: "lb", at: new Date().toISOString() }, "2026-12-25");
        else if (!now && act < 11) await startWorkout(db, day, null, "lb");
        else if (now) {
          const sets = await db.sets.where("workout_id").equals(now.id).sortBy("position"), s = roll.pick(sets);
          if (act < 9) { const v = { reps: roll.upTo(20), weight: roll.upTo(300) }; await tickSet(db, s.id, v.reps, v.weight); open[at].set(s.id, v); }
          else if (act === 9) { await untickSet(db, s.id); open[at].delete(s.id); }
          else if (act === 10) await roll.pick([() => addSet(db, s), () => rearrange(db, now.id, 0, 1), () => noteOn(db, s.id, `note ${i}`), () => swapExercise(db, [s.id], "bench"), () => saveDraft(db)])();
          else if (open[at].size) { await finishWorkout(db, now.id); for (const [id, v] of open[at]) wanted.set(id, v); open[at].clear(); }
        } else {
          const past = (await db.workouts.toArray()).filter((w) => w.finished_at && !w.deleted);
          if (past.length && roll.chance(0.4)) { const w = roll.pick(past); await deleteWorkout(db, w.id); gone.add(w.id); }
        }
      }
      cloud.bad = 0;
      for (let i = 0; i < 2; i++) for (const db of phones) await sync(db, cloud);
      const [a, b] = await Promise.all(phones.map(settled));
      const fresh = new LocalDb(`s${seed}-new`);
      await sync(fresh, cloud);
      const c = await settled(fresh);
      // Sets that are still in an open workout are on one phone only.
      const finished = (x: typeof a, db: LocalDb) => db.workouts.toArray().then((ws) => { const done = new Set(ws.filter((w) => w.finished_at).map((w) => w.id)); return db.sets.toArray().then((rows) => { const ids = new Set(rows.filter((s) => done.has(s.workout_id)).map((s) => s.id)); return { ...x, sets: x.sets.filter((s) => ids.has(s[0] as string)) }; }); });
      expect(await finished(a, phones[0]), `phones differ, seed ${seed}`).toEqual(c);
      expect(await finished(b, phones[1]), `phones differ, seed ${seed}`).toEqual(c);
      for (const [id, v] of wanted) expect(await fresh.sets.get(id), `set lost, seed ${seed}`).toMatchObject(v);
      for (const id of gone) expect((await fresh.workouts.get(id))?.deleted, `deleted workout came back, seed ${seed}`).toBe(true);
      for (const db of phones) expect(await unsent(db)).toBe(0);
      // Everything deleted can come back, and a backup restores into an empty phone.
      for (const x of await recentlyDeleted(fresh)) await bringBack(fresh, x);
      expect((await fresh.workouts.toArray()).every((w) => !w.deleted)).toBe(true);
      const file = await makeBackup(fresh), before = await settled(fresh);
      await fresh.delete();
      const copy = new LocalDb(`s${seed}-new`);
      await restoreBackup(copy, file);
      expect(await settled(copy), `backup, seed ${seed}`).toEqual(before);
      for (const x of [...phones, copy]) x.close();
    }
  }, 120_000);

  it("fills a new phone with five years of training", async () => {
    const cloud = new ShakyCloud(), old = "2024-01-01T00:00:00.000Z";
    for (let w = 0; w < 1300; w++) {
      cloud.tables.workouts.set(`w${w}`, { id: `w${w}`, title: "Push", program_id: null, day_id: null, started_at: old, finished_at: old, local_date: "2024-01-01", deleted: false, updated_at: old, synced_at: new Date(1.7e12 + w).toISOString() });
      const details: Record<string, object> = {};
      for (let n = 0; n < 22; n++) {
        const id = `w${w}s${n}`;
        cloud.tables.sets.set(id, { id, workout_id: `w${w}`, exercise_id: "bench", position: n, set_type: "WRK", reps: 8, weight: 100, unit: "lb", note: "", done_at: old, deleted: false, updated_at: old, synced_at: new Date(1.7e12 + w).toISOString() });
        details[id] = { series: "A", target: "8-10", rest: 90, tempo: "3-0-1-0" };
      }
      cloud.tables.records.set(`details:w${w}`, { id: `details:w${w}`, kind: "setting", day: null, data: { value: details }, deleted: false, updated_at: old, synced_at: new Date(1.7e12 + w).toISOString() });
    }
    const db = new LocalDb("new-phone"), start = Date.now();
    await sync(db, cloud);
    console.log("new phone, 5 years:", Date.now() - start, "ms");
    expect([await db.workouts.count(), await db.sets.count()]).toEqual([1300, 28600]);
    expect(await db.sets.get("w7s3")).toMatchObject({ series: "A", tempo: "3-0-1-0", weight: 100 });
    expect(await unsent(db)).toBe(0);
  }, 120_000);
});
