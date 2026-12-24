import type { Cloud, CloudRecord, CloudSet, CloudWorkout } from "./cloud";
import type { LocalDb, RecordRow, SetRow, WorkoutRow } from "./db";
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

async function push(db: LocalDb, cloud: Cloud) {
  const workouts = await db.workouts.where("dirty").equals(1).filter((w) => w.finished_at !== null).toArray();
  for (let i = 0; i < workouts.length; i += BATCH) {
    const rows = workouts.slice(i, i + BATCH);
    await cloud.pushWorkouts(rows.map(toCloudWorkout));
    await markClean(db, "workouts", rows);
  }
  const finished = new Set(await db.workouts.filter((w) => w.finished_at !== null).primaryKeys());
  const sets = await db.sets.where("dirty").equals(1)
    .filter((s) => finished.has(s.workout_id) && s.done_at !== null).toArray();
  for (let i = 0; i < sets.length; i += BATCH) {
    const rows = sets.slice(i, i + BATCH);
    await cloud.pushSets(rows.map(toCloudSet));
    await markClean(db, "sets", rows);
  }
  const records = await db.records.where("dirty").equals(1).toArray();
  for (let i = 0; i < records.length; i += BATCH) {
    const rows = records.slice(i, i + BATCH);
    await cloud.pushRecords(rows.map(({ dirty: _dirty, ...r }: RecordRow): CloudRecord => r));
    await markClean(db, "records", rows);
  }
}

type Synced = "workouts" | "sets" | "records";

/** Only clean if nobody edited the row while it was being sent. */
async function markClean(db: LocalDb, name: Synced, rows: { id: string; updated_at: string }[]) {
  await db.transaction("rw", db[name], async () => {
    for (const row of rows) {
      const now = await db[name].get(row.id);
      if (now?.updated_at === row.updated_at) await db[name].update(row.id, { dirty: 0 });
    }
  });
}

async function pull(db: LocalDb, cloud: Cloud) {
  for (const name of ["workouts", "sets", "records"] as const) {
    const cursor = `cursor-${name}`;
    const last = await db.get(cursor, START);
    const since = last === START ? START : new Date(Date.parse(last) - OVERLAP_MS).toISOString();
    const rows = name === "workouts" ? await cloud.pullWorkouts(since)
      : name === "sets" ? await cloud.pullSets(since) : await cloud.pullRecords(since);
    let newest = last;
    await db.transaction("rw", db[name], db.kv, async () => {
      for (const row of rows) {
        const { synced_at, ...rest } = row as CloudSet & CloudWorkout & CloudRecord & { user_id?: string };
        delete rest.user_id;
        if (synced_at && Date.parse(synced_at) > Date.parse(newest)) newest = synced_at;
        const mine = await db[name].get(row.id);
        if (mine && Date.parse(mine.updated_at) >= Date.parse(row.updated_at)) continue;
        if (name === "workouts") await db.workouts.put({ ...rest, dirty: 0 });
        else if (name === "records") await db.records.put({ ...rest, dirty: 0 });
        else await db.sets.put({ series: "", target: "", rest: 0, ...mine, ...rest, weight: Number(rest.weight), dirty: 0 });
      }
      await db.put(cursor, newest);
    });
  }
}

export interface SharedInfo { weeks: SharedWeek[]; partner: string | null }

let running: Promise<void> | null = null;

/** Sends what's new, fetches what's new, and refreshes the shared streak. */
export function sync(db: LocalDb, cloud: Cloud): Promise<void> {
  running ??= (async () => {
    await push(db, cloud);
    await pull(db, cloud);
    const [weeks, partner, me] = await Promise.all([cloud.sharedWeeks(), cloud.partnerName(), cloud.me()]);
    await db.put("me", me);
    await db.put("shared", { weeks, partner } satisfies SharedInfo);
  })().finally(() => { running = null; });
  return running;
}
