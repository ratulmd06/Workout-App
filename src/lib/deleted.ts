import { editTime, localDate } from "./dates";
import type { LocalDb } from "./db";
import { detailsId } from "./details";
import type { CustomExercise, Routine, Weigh } from "./records";

export interface Deleted { id: string; source: "workout" | "record"; what: string; name: string; at: string; day: string | null }

/** What was deleted, newest first. Deleting only marks a row, so all of it is still on the phone and online. */
export async function recentlyDeleted(db: LocalDb): Promise<Deleted[]> {
  const [workouts, records] = await Promise.all([db.workouts.toArray(), db.records.where("kind").anyOf("routine", "exercise", "weigh").toArray()]);
  return [
    ...workouts.filter((w) => w.deleted && w.finished_at !== null).map((w): Deleted => ({ id: w.id, source: "workout", what: "Logged workout", name: w.title, at: w.updated_at, day: w.local_date })),
    ...records.filter((r) => r.deleted).map((r): Deleted => {
      const base = { id: r.id, source: "record" as const, at: r.updated_at, day: null };
      if (r.kind === "routine") return { ...base, what: "Your workout", name: (r.data as Routine).title };
      if (r.kind === "exercise") return { ...base, what: "Your exercise", name: (r.data as CustomExercise).name };
      const w = r.data as Weigh;
      return { ...base, what: "Weigh-in", name: `${w.weight} ${w.unit}`, day: r.day ?? localDate(new Date(w.at)) };
    }),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Puts it back everywhere, a logged workout together with its sets. */
export async function bringBack(db: LocalDb, item: Pick<Deleted, "id" | "source">) {
  const back = (r: { deleted: boolean; updated_at: string; dirty: 0 | 1 }) => { r.deleted = false; r.updated_at = editTime(r.updated_at); r.dirty = 1; };
  await db.transaction("rw", db.workouts, db.sets, db.records, async () => {
    if (item.source === "record") return void await db.records.where("id").equals(item.id).modify(back);
    await db.workouts.where("id").equals(item.id).modify(back);
    await db.sets.where("workout_id").equals(item.id).modify(back);
    await db.records.where("id").equals(detailsId(item.id)).modify(back);
  });
}
