import { type Day, isLift, SET_NAMES, targetText } from "../data/programs";
import { byTime, editTime, localDate } from "./dates";
import { detailsId, saveDetails } from "./details";
import { clearDraft } from "./draft";
import type { LocalDb, SetRow, WorkoutRow } from "./db";
import { type Lift, newRecords, type Unit } from "./metrics";
import { moveSeries } from "./series";
import { forToday } from "./today";

/** The rest period, stored as clock times so nothing has to keep running. */
export interface Rest { startedAt: number; endsAt: number }
export const restLeft = (r: Rest | null, now: number) => (r ? Math.max(0, Math.ceil((r.endsAt - now) / 1000)) : 0);

const stamp = () => new Date().toISOString();
/** The open workout. It never goes to the cloud as it is, so it is always among the few changed rows. */
export const active = (db: LocalDb) =>
  db.workouts.where("dirty").equals(1).filter((w) => w.finished_at === null && !w.deleted).first();

/** Starts a workout, with the changes made to it earlier today. */
export async function startWorkout(db: LocalDb, planned: Day, programId: string | null, unit: Unit): Promise<string> {
  const { day } = await forToday(db, planned);
  return db.transaction("rw", db.workouts, db.sets, db.kv, async () => {
    const open = await active(db);
    if (open) return open.id;
    const now = stamp();
    const workout: WorkoutRow = {
      id: crypto.randomUUID(), title: day.title, program_id: programId, day_id: day.id,
      started_at: now, finished_at: null, local_date: localDate(), deleted: false, updated_at: now, dirty: 1,
    };
    let position = 0;
    const sets: SetRow[] = day.exercises.flatMap((e) => e.sets.map((s, i) => ({
      id: crypto.randomUUID(), workout_id: workout.id, exercise_id: e.exerciseId, position: position++,
      series: e.series, tempo: e.tempo, set_type: s.type, target: targetText(s),
      rest: s.rest, reps: null, weight: null, unit, done_at: null, ...(e.note && i === 0 ? { note: e.note } : {}), deleted: false, updated_at: now, dirty: 1 as const,
    })));
    await db.workouts.add(workout);
    await db.sets.bulkAdd(sets);
    await db.put("rest", null);
    return workout.id;
  });
}

/** Logs a workout as done without any sets. Deleting it from the logs undoes it. */
export async function markOff(db: LocalDb, day: Day, programId: string) {
  const now = stamp();
  await db.workouts.add({
    id: crypto.randomUUID(), title: day.title, program_id: programId, day_id: day.id,
    started_at: now, finished_at: now, local_date: localDate(), deleted: false, updated_at: now, dirty: 1,
  });
}

/** Saves what is typed straight away, so a crash can't lose it. */
export async function editSet(db: LocalDb, id: string, patch: { reps?: number | null; weight?: number | null }) {
  await db.sets.update(id, { ...patch, updated_at: stamp(), dirty: 1 });
}

/** What the database accepts for a logged set. */
function checkLift(reps: number, weight: number) {
  if (!Number.isInteger(reps) || reps < 0 || reps > 1000) throw new Error("Reps must be a whole number up to 1000");
  if (!Number.isFinite(weight) || weight < 0 || weight > 5000) throw new Error("Weight must be between 0 and 5000");
}

/** Corrects a set that is already logged, in the open workout or in an old one. It stays logged, at the same time. */
export async function correctSet(db: LocalDb, id: string, reps: number, weight: number) {
  checkLift(reps, weight);
  await db.transaction("rw", db.sets, async () => {
    const set = await db.sets.get(id);
    if (!set || set.deleted) throw new Error("That set is gone");
    if (set.reps === reps && set.weight === weight) return;
    await db.sets.update(id, { reps, weight, updated_at: editTime(set.updated_at), dirty: 1 });
  });
}

/** Lifts already logged for an exercise, without warm-ups and holds for time. */
export async function history(db: LocalDb, exerciseId: string): Promise<(Lift & { id: string; done_at: string })[]> {
  // Read first, then filter: a filter inside the database goes row by row, which is slow after a few years.
  const rows = (await db.sets.where("exercise_id").equals(exerciseId).toArray())
    .filter((s) => s.done_at !== null && !s.deleted && isLift(s) && s.reps !== null && s.weight !== null);
  const workouts = await db.workouts.bulkGet([...new Set(rows.map((r) => r.workout_id))]);
  const live = new Set(workouts.filter((w) => w && !w.deleted).map((w) => w!.id));
  return rows.filter((r) => live.has(r.workout_id))
    .map((r) => ({ id: r.id, weight: r.weight!, reps: r.reps!, unit: r.unit, done_at: r.done_at! }))
    .sort((a, b) => byTime(a.done_at, b.done_at));
}

export async function tickSet(db: LocalDb, id: string, reps: number, weight: number, now = Date.now()): Promise<string[]> {
  checkLift(reps, weight);
  const set = await db.sets.get(id);
  if (!set) throw new Error("That set is gone");
  // Saved before anything else. Looking up records reads years of sets, and the app may be closed meanwhile.
  const at = new Date(now).toISOString();
  await db.transaction("rw", db.sets, db.kv, async () => {
    await db.sets.update(id, { reps, weight, done_at: at, updated_at: at, dirty: 1 });
    await db.put("rest", { startedAt: now, endsAt: now + set.rest * 1000 } satisfies Rest);
  });
  if (!isLift(set)) return [];
  const before = (await history(db, set.exercise_id)).filter((l) => l.id !== id);
  return newRecords({ weight, reps, unit: set.unit }, before);
}

/** Swaps an exercise in the open workout. Sets that are already logged stay as they were. */
export async function swapExercise(db: LocalDb, setIds: string[], exerciseId: string) {
  await db.transaction("rw", db.sets, async () => {
    for (const s of await db.sets.bulkGet(setIds)) {
      if (s && !s.done_at) await db.sets.update(s.id, { exercise_id: exerciseId, weight: null, reps: null, updated_at: stamp(), dirty: 1 });
    }
  });
}

export async function addSet(db: LocalDb, after: SetRow) {
  await db.transaction("rw", db.sets, async () => {
    const rows = await db.sets.where("workout_id").equals(after.workout_id).toArray();
    for (const s of rows) if (s.position > after.position) await db.sets.update(s.id, { position: s.position + 1, updated_at: stamp(), dirty: 1 });
    await db.sets.add({ ...after, id: crypto.randomUUID(), position: after.position + 1, reps: null, weight: null, done_at: null, note: "", updated_at: stamp(), dirty: 1 });
  });
}

/** Adds another exercise to the end of the open workout, for today only. */
export async function addExercise(db: LocalDb, workout: WorkoutRow, exerciseId: string, unit: Unit) {
  await db.transaction("rw", db.sets, async () => {
    const rows = await db.sets.where("workout_id").equals(workout.id).sortBy("position");
    const letters = rows.map((s) => s.series.charCodeAt(0)).filter((n) => n >= 65 && n < 90);
    const series = String.fromCharCode(Math.max(64, ...letters) + 1);
    const from = (rows.at(-1)?.position ?? -1) + 1;
    await db.sets.bulkAdd([0, 1, 2].map((i): SetRow => ({
      id: crypto.randomUUID(), workout_id: workout.id, exercise_id: exerciseId, position: from + i, series, set_type: "WRK",
      target: "8-12", rest: 90, reps: null, weight: null, unit, done_at: null, deleted: false, updated_at: stamp(), dirty: 1,
    })));
  });
}

/** Puts a whole series of the open workout in another place. Logged sets move along with their values. */
export async function rearrange(db: LocalDb, workoutId: string, from: number, to: number) {
  await db.transaction("rw", db.sets, async () => {
    const before = await db.sets.where("workout_id").equals(workoutId).sortBy("position");
    for (const [position, s] of moveSeries(before, from, to).entries()) {
      const old = before.find((x) => x.id === s.id)!;
      if (old.position !== position || old.series !== s.series) await db.sets.update(s.id, { position, series: s.series, updated_at: stamp(), dirty: 1 });
    }
  });
}

/** Only for a set that isn't logged. */
export async function removeSet(db: LocalDb, id: string) {
  await db.transaction("rw", db.sets, async () => { if (!(await db.sets.get(id))?.done_at) await db.sets.delete(id); });
}

export async function noteOn(db: LocalDb, id: string, note: string) {
  await db.sets.update(id, { note: note.slice(0, 500), updated_at: stamp(), dirty: 1 });
}

/** Removes a finished workout everywhere. */
export async function deleteWorkout(db: LocalDb, id: string) {
  await db.transaction("rw", db.workouts, db.sets, db.records, async () => {
    const drop = (r: { deleted: boolean; updated_at: string; dirty: 0 | 1 }) => { r.deleted = true; r.updated_at = editTime(r.updated_at); r.dirty = 1; };
    await db.workouts.where("id").equals(id).modify(drop);
    await db.sets.where("workout_id").equals(id).modify(drop);
    await db.records.where("id").equals(detailsId(id)).modify(drop);
  });
}

/** Counts down a hold, on the same clock as the rest. */
export const startHold = (db: LocalDb, seconds: number, now = Date.now()) => db.put("rest", { startedAt: now, endsAt: now + seconds * 1000 } satisfies Rest);

export async function untickSet(db: LocalDb, id: string) {
  await db.transaction("rw", db.sets, db.kv, async () => {
    await db.sets.update(id, { done_at: null, updated_at: stamp(), dirty: 1 });
    await db.put("rest", null);
  });
}

export async function moveRest(db: LocalDb, seconds: number) {
  await db.transaction("rw", db.kv, async () => {
    const rest = await db.get<Rest | null>("rest", null);
    if (rest) await db.put("rest", { ...rest, endsAt: Math.max(Date.now(), rest.endsAt + seconds * 1000) });
  });
}

/** Keeps the ticked sets and drops the rest. */
export async function finishWorkout(db: LocalDb, id: string) {
  await db.transaction("rw", db.workouts, db.sets, db.kv, db.records, async () => {
    const sets = await db.sets.where("workout_id").equals(id).toArray();
    if (!sets.some((s) => s.done_at)) throw new Error("Log at least one set first");
    await db.sets.bulkDelete(sets.filter((s) => !s.done_at).map((s) => s.id));
    const now = stamp();
    await saveDetails(db, id);
    await db.workouts.update(id, { finished_at: now, updated_at: now, dirty: 1 });
    await db.put("rest", null);
    await clearDraft(db, id);
  });
}

/** Only for a workout that was never finished, so nothing is in the cloud. */
export async function discardWorkout(db: LocalDb, id: string) {
  await db.transaction("rw", db.workouts, db.sets, db.kv, db.records, async () => {
    const w = await db.workouts.get(id);
    if (!w) return; // a second tap
    if (w.finished_at !== null) throw new Error("Only an open workout can be discarded");
    await db.sets.where("workout_id").equals(id).delete();
    await db.workouts.delete(id);
    await db.put("rest", null);
    await clearDraft(db, id);
  });
}

/** `level` is no longer used, but phones on an older version drop a plan without it. */
export interface Plan { programId: string; level: string; startedOn: string; /** Workouts before the phase it was started from. */ skip?: number }
export const setName = (s: SetRow) => SET_NAMES[s.set_type] ?? s.set_type;
