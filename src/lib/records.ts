import { editTime } from "./dates";
import type { PlannedExercise } from "../data/programs";
import type { Kind, LocalDb, RecordRow } from "./db";
import type { Unit } from "./metrics";

/** The app no longer logs food. The kinds stay so that older entries and backups still sync and load. */
interface Nutrients { kcal: number; protein: number; carbs: number; fat: number; fiber?: number; sugar?: number; sodium?: number }
export interface Weigh { weight: number; unit: Unit; at: string }
interface Food extends Nutrients { name: string; serving: string; qty: number; hour: number }
interface SavedFood extends Nutrients { name: string; serving: string; items?: Food[] }
/** `program` is set when the workout belongs to one program and has no use outside it. */
export interface Routine { title: string; exercises: PlannedExercise[]; program?: string; onDemand?: OnDemand }
/** Marks a ready-made workout for any day. `order` is its place in the list, and `tags` are the tabs it shows under. */
export interface OnDemand { level: string; order: number; tags: string[]; about?: string }
export interface CustomExercise { name: string; primary: string; secondary: string[]; equipment: string; how?: string }
export interface Planned { title: string; routineId?: string; programId?: string; level?: string; dayId?: string }

interface Shapes { weigh: Weigh; food: Food; savedFood: SavedFood; routine: Routine; exercise: CustomExercise; planned: Planned; setting: { value: unknown } }
export type Rec<K extends Kind> = Omit<RecordRow, "data" | "kind"> & { kind: K; data: Shapes[K] };

export async function save<K extends Kind>(db: LocalDb, kind: K, data: Shapes[K], day: string | null = null, id: string = crypto.randomUUID()) {
  await db.transaction("rw", db.records, async () => {
    const before = await db.records.get(id);
    await db.records.put({ id, kind, day, data, deleted: false, updated_at: editTime(before?.updated_at), dirty: 1 });
  });
  return id;
}
/** Marks as deleted, so that the deletion also reaches the person's other devices. */
export const remove = (db: LocalDb, id: string) =>
  db.records.where("id").equals(id).modify((r) => { r.deleted = true; r.updated_at = editTime(r.updated_at); r.dirty = 1; });

export const all = async <K extends Kind>(db: LocalDb, kind: K) =>
  (await db.records.where("kind").equals(kind).filter((r) => !r.deleted).toArray()) as Rec<K>[];
export const onDay = async <K extends Kind>(db: LocalDb, kind: K, day: string) =>
  (await db.records.where("[kind+day]").equals([kind, day]).filter((r) => !r.deleted).toArray()) as Rec<K>[];
export const between = async <K extends Kind>(db: LocalDb, kind: K, from: string, to: string) =>
  (await db.records.where("[kind+day]").between([kind, from], [kind, to], true, true).filter((r) => !r.deleted).toArray()) as Rec<K>[];

export async function setting<T>(db: LocalDb, name: string, fallback: T): Promise<T> {
  const r = (await db.records.get(`setting:${name}`)) as Rec<"setting"> | undefined;
  return r && !r.deleted ? (r.data.value as T) : fallback;
}
export const setSetting = (db: LocalDb, name: string, value: unknown) => save(db, "setting", { value }, null, `setting:${name}`);
