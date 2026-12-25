import Dexie, { type Table } from "dexie";
import type { SetType } from "../data/programs";
import type { Unit } from "./metrics";

/** Rows on this phone. `dirty` means the cloud doesn't have this version yet. */
export interface WorkoutRow {
  id: string; title: string; program_id: string | null; day_id: string | null;
  started_at: string; finished_at: string | null; local_date: string;
  deleted: boolean; updated_at: string; dirty: 0 | 1;
}
export interface SetRow {
  id: string; workout_id: string; exercise_id: string; position: number;
  series: string; tempo?: string; set_type: SetType; target: string; rest: number;
  reps: number | null; weight: number | null; unit: Unit;
  done_at: string | null; note?: string; deleted: boolean; updated_at: string; dirty: 0 | 1;
}
export type Kind = "weigh" | "food" | "savedFood" | "routine" | "exercise" | "planned" | "setting";
export interface RecordRow {
  id: string; kind: Kind; day: string | null; data: object;
  deleted: boolean; updated_at: string; dirty: 0 | 1;
}
interface KeyValue { key: string; value: unknown }

export class LocalDb extends Dexie {
  workouts!: Table<WorkoutRow, string>;
  sets!: Table<SetRow, string>;
  records!: Table<RecordRow, string>;
  kv!: Table<KeyValue, string>;

  /** One database per person, so two people can share a phone without mixing logs. */
  constructor(userId: string) {
    // Strict: a set counts as saved once it is on the disk, so an empty battery can't take it back.
    super(`workout-${userId}`, { chromeTransactionDurability: "strict" });
    this.version(1).stores({
      workouts: "id, dirty, finished_at, local_date",
      sets: "id, dirty, workout_id, exercise_id",
      kv: "key",
    });
    this.version(2).stores({ records: "id, dirty, kind, [kind+day]" });
  }
  async get<T>(key: string, fallback: T): Promise<T> {
    return ((await this.kv.get(key))?.value as T | undefined) ?? fallback;
  }
  async put(key: string, value: unknown) { await this.kv.put({ key, value }); }
}
