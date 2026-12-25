import type { Cloud, CloudRecord, CloudSet, CloudWorkout } from "./cloud";
import { goodRecord, goodSet, goodWorkout } from "./check";
import { applyDetails } from "./details";
import type { Table } from "dexie";
import type { LocalDb, SetRow, WorkoutRow } from "./db";
import type { SharedWeek } from "./streak";

const START = "1970-01-01T00:00:00.000Z";
const BATCH = 200;
/** Re-read a little of the past, in case two saves on the server overlapped. */
const OVERLAP_MS = 60_000;

/** Unfinished workouts and unticked sets stay on the phone. */
function toCloudWorkout(w: WorkoutRow): CloudWorkout {
  const { dirty: _dirty, finished_at, ...rest } = w;
  return { ...rest, finished_at: finished_at! };
}
function toCloudSet(s: SetRow): CloudSet {
  const { id, workout_id, exercise_id, position, set_type, unit, deleted, updated_at } = s;
  return { id, workout_id, exercise_id, position, set_type, unit, deleted, updated_at, note: s.note ?? "", reps: s.reps!, weight: s.weight!, done_at: s.done_at! };
}

/**
 * Sends rows in batches. If the server rejects a batch, its rows go one by one,
 * so a single bad row can't hold back everything else.
 */
async function send<T extends { id: string; updated_at: string }>(db: LocalDb, name: Synced, rows: T[], go: (rows: T[]) => Promise<void>): Promise<unknown> {
  let rejected: unknown;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    try {
      await go(batch);
      await markClean(db, name, batch);
    } catch (error) {
      if (!isRejection(error)) throw error;
      for (const row of batch) {
        try { await go([row]); await markClean(db, name, [row]); }
        catch (e) { if (!isRejection(e)) throw e; rejected = e; }
      }
    }
  }
  return rejected;
}
/** Database errors carry a code. A lost connection doesn't. */
const isRejection = (e: unknown) => typeof (e as { code?: unknown } | null)?.code === "string" && (e as { code: string }).code !== "";

async function push(db: LocalDb, cloud: Cloud): Promise<unknown> {
  const workouts = await db.workouts.where("dirty").equals(1).filter((w) => w.finished_at !== null).toArray();
  const a = await send(db, "workouts", workouts, (rows) => cloud.pushWorkouts(rows.map(toCloudWorkout)));
  const logged = await db.sets.where("dirty").equals(1).filter((s) => s.done_at !== null).toArray();
  const theirs = await db.workouts.bulkGet([...new Set(logged.map((s) => s.workout_id))]);
  const finished = new Set(theirs.filter((w) => w && w.finished_at !== null).map((w) => w!.id));
  const sets = logged.filter((s) => finished.has(s.workout_id));
  const b = await send(db, "sets", sets, (rows) => cloud.pushSets(rows.map(toCloudSet)));
  const records = await db.records.where("dirty").equals(1).toArray();
  const c = await send(db, "records", records, (rows) => cloud.pushRecords(rows.map(({ dirty: _dirty, ...r }): CloudRecord => r)));
  return a ?? b ?? c;
}

type Synced = "workouts" | "sets" | "records";

/** Finished work the cloud doesn't have yet. The open workout is saved as a draft record. */
export async function unsent(db: LocalDb): Promise<number> {
  const open = new Set(await db.workouts.where("dirty").equals(1).filter((w) => w.finished_at === null).primaryKeys());
  return await db.workouts.where("dirty").equals(1).filter((w) => w.finished_at !== null).count()
    + await db.sets.where("dirty").equals(1).filter((s) => s.done_at !== null && !open.has(s.workout_id)).count()
    + await db.records.where("dirty").equals(1).count();
}

/** Only clean if nobody edited the row while it was being sent. */
async function markClean(db: LocalDb, name: Synced, rows: { id: string; updated_at: string }[]) {
  await db.transaction("rw", db[name], async () => {
    const now = await (db[name] as Table<{ updated_at: string }, string>).bulkGet(rows.map((r) => r.id));
    const same = rows.filter((r, i) => now[i]?.updated_at === r.updated_at).map((r) => r.id);
    await (db[name] as Table<{ dirty: 0 | 1 }, string>).where("id").anyOf(same).modify({ dirty: 0 });
  });
}

async function pull(db: LocalDb, cloud: Cloud) {
  for (const name of ["workouts", "sets", "records"] as const) {
    const cursor = `cursor-${name}`;
    const last = await db.get(cursor, START);
    const since = last === START ? START : new Date(Date.parse(last) - OVERLAP_MS).toISOString();
    const rows = name === "workouts" ? await cloud.pullWorkouts(since)
      : name === "sets" ? await cloud.pullSets(since) : await cloud.pullRecords(since);
    const good = name === "workouts" ? goodWorkout : name === "sets" ? goodSet : goodRecord;
    let newest = last;
    await db.transaction("rw", db[name], db.kv, async () => {
      const table = db[name] as Table<{ updated_at: string }, string>;
      // All at once: row by row, a new phone would take minutes for years of training.
      const known = new Map((await table.bulkGet(rows.map((r) => r.id))).flatMap((r, i) => (r ? [[rows[i].id, r] as const] : [])));
      const next = new Map<string, { updated_at: string }>();
      for (const row of rows) {
        const { synced_at, ...rest } = row as CloudSet & CloudWorkout & CloudRecord & { user_id?: string };
        delete rest.user_id;
        if (synced_at && Date.parse(synced_at) > Date.parse(newest)) newest = synced_at;
        if (!good(row)) continue;
        const mine = next.get(row.id) ?? known.get(row.id);
        if (mine && Date.parse(mine.updated_at) >= Date.parse(row.updated_at)) continue;
        const fresh = name === "sets" ? { series: "", target: "", rest: 0, ...mine, ...rest, weight: Number(rest.weight), dirty: 0 } : { ...rest, dirty: 0 };
        next.set(row.id, fresh);
      }
      await table.bulkPut([...next.values()]);
      await db.put(cursor, newest);
    });
    if (name === "records") await applyDetails(db, (rows as CloudRecord[]).filter(goodRecord));
  }
}

export interface SharedInfo { weeks: SharedWeek[]; partner: string | null }

let running: Promise<void> | null = null;

/** Sends what's new, fetches what's new, and refreshes the shared streak. */
export function sync(db: LocalDb, cloud: Cloud): Promise<void> {
  running ??= (async () => {
    const rejected = await push(db, cloud);
    await pull(db, cloud);
    const [weeks, partner, me] = await Promise.all([cloud.sharedWeeks(), cloud.partnerName(), cloud.me()]);
    await db.put("me", me);
    await db.put("shared", { weeks, partner } satisfies SharedInfo);
    if (rejected) throw rejected;
    await db.put("lastSync", new Date().toISOString());
  })().finally(() => { running = null; });
  return running;
}
