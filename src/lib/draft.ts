import type { LocalDb, SetRow, WorkoutRow } from "./db";
import { setSetting, setting } from "./records";
import { active } from "./session";

/** A copy of the workout in progress, saved to the cloud while it is still going. */
export interface Draft { workout: WorkoutRow; sets: SetRow[] }
const NAME = "openWorkout";
/** The database takes at most 50,000 bytes for one record. */
const LIMIT = 45_000;

export async function saveDraft(db: LocalDb) {
  await db.transaction("rw", db.workouts, db.sets, db.records, async () => {
    const workout = await active(db);
    if (!workout) return;
    const sets = await db.sets.where("workout_id").equals(workout.id).sortBy("position");
    const size = (s: SetRow[]) => new TextEncoder().encode(JSON.stringify(s)).length;
    const draft: Draft = { workout, sets: size(sets) < LIMIT ? sets : sets.filter((s) => s.done_at) };
    const old = await setting<Draft | null>(db, NAME, null);
    if (JSON.stringify(old) !== JSON.stringify(draft)) await setSetting(db, NAME, draft);
  });
}

/** A workout left open on another phone, or on this one before its data was lost. */
export async function findDraft(db: LocalDb): Promise<Draft | null> {
  const draft = await setting<Draft | null>(db, NAME, null);
  if (!draft || (await active(db))) return null;
  const known = await db.workouts.get(draft.workout.id);
  return known && (known.finished_at || known.deleted) ? null : draft;
}

export async function resumeDraft(db: LocalDb, draft: Draft) {
  await db.transaction("rw", db.workouts, db.sets, db.kv, async () => {
    if (await active(db)) return;
    await db.workouts.put({ ...draft.workout, dirty: 1 });
    await db.sets.bulkPut(draft.sets.map((s) => ({ ...s, dirty: 1 as const })));
    await db.put("rest", null);
  });
}

export async function clearDraft(db: LocalDb, workoutId: string) {
  const draft = await setting<Draft | null>(db, NAME, null);
  if (draft?.workout.id === workoutId) await setSetting(db, NAME, null);
}
