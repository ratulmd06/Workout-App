import type { LocalDb, SetRow } from "./db";
import type { RecordRow } from "./db";
import { save } from "./records";

/**
 * How each set was planned (series letter, target reps, rest, tempo). The sets
 * table in the cloud holds what was lifted, so the plan travels beside it.
 */
type Detail = Pick<SetRow, "series" | "target" | "rest" | "tempo">;
const PREFIX = "details:";
export const detailsId = (workoutId: string) => `${PREFIX}${workoutId}`;

export async function saveDetails(db: LocalDb, workoutId: string) {
  const sets = await db.sets.where("workout_id").equals(workoutId).filter((s) => s.done_at !== null && s.target !== "").toArray();
  if (!sets.length) return;
  const value = Object.fromEntries(sets.map((s): [string, Detail] => [s.id, { series: s.series, target: s.target, rest: s.rest, tempo: s.tempo }]));
  await save(db, "setting", { value }, null, detailsId(workoutId));
}

/** Workouts finished before this was saved still have their details on this phone. */
export async function saveOldDetails(db: LocalDb) {
  const saved = new Set(await db.records.where("id").startsWith(PREFIX).primaryKeys());
  for (const w of await db.workouts.toArray()) {
    if (w.finished_at !== null && !w.deleted && !saved.has(detailsId(w.id))) await saveDetails(db, w.id);
  }
}

/** Also for a deleted workout, so that it is whole if someone brings it back on this phone. */
export async function applyDetails(db: LocalDb, records: Pick<RecordRow, "id" | "data" | "deleted">[]) {
  const details = new Map(records.filter((r) => r.id.startsWith(PREFIX)).flatMap((r) => Object.entries((r.data as { value: Record<string, Detail> }).value)));
  if (!details.size) return;
  await db.transaction("rw", db.sets, async () => {
    const sets = (await db.sets.bulkGet([...details.keys()])).filter((s) => s !== undefined && !s.target) as SetRow[];
    await db.sets.bulkPut(sets.map((s) => { const { series, target, rest, tempo } = details.get(s.id)!; return { ...s, series, target, rest, tempo }; }));
  });
}
