import type { LocalDb, RecordRow, SetRow, WorkoutRow } from "./db";

interface Backup { made: string; workouts: Omit<WorkoutRow, "dirty">[]; sets: Omit<SetRow, "dirty">[]; records: Omit<RecordRow, "dirty">[] }
const TABLES = ["workouts", "sets", "records"] as const;

export async function makeBackup(db: LocalDb): Promise<string> {
  const strip = <T extends { dirty: 0 | 1 }>(rows: T[]) => rows.map(({ dirty: _dirty, ...r }) => r);
  const backup: Backup = {
    made: new Date().toISOString(), workouts: strip(await db.workouts.toArray()), sets: strip(await db.sets.toArray()), records: strip(await db.records.toArray()),
  };
  return JSON.stringify(backup, null, 2);
}

/** Adds what the file has and this phone doesn't. Anything newer on the phone wins. */
export async function restoreBackup(db: LocalDb, text: string): Promise<number> {
  let file: Partial<Backup>;
  try { file = JSON.parse(text) as Partial<Backup>; } catch { throw new Error("That file isn't a backup from this app"); }
  const valid = TABLES.every((t) => Array.isArray(file?.[t]) && file[t].every((r) => typeof r?.id === "string" && !Number.isNaN(Date.parse(r.updated_at))));
  if (!valid) throw new Error("That file isn't a backup from this app");
  let added = 0;
  await db.transaction("rw", db.workouts, db.sets, db.records, async () => {
    for (const t of TABLES) {
      for (const row of file[t]!) {
        const mine = await db.table(t).get(row.id) as { updated_at: string } | undefined;
        if (mine && Date.parse(mine.updated_at) >= Date.parse(row.updated_at)) continue;
        await db.table(t).put({ ...row, dirty: 1 });
        added += 1;
      }
    }
  });
  return added;
}
