import type { Day, PlannedExercise } from "../data/programs";
import { localDate } from "./dates";
import type { LocalDb } from "./db";
import { setSetting, setting } from "./records";

/** Changes made to a workout before it is started. They count for one day, and the workout itself stays as it is. */
export interface Changes { date: string; days: Record<string, PlannedExercise[]> }
const NAME = "todayChanges";

async function changes(db: LocalDb): Promise<Changes> {
  const saved = await setting<Changes | null>(db, NAME, null);
  return saved?.date === localDate() ? saved : { date: localDate(), days: {} };
}

/** The workout the way it is to be done today. */
export async function forToday(db: LocalDb, day: Day): Promise<{ day: Day; changed: boolean }> {
  const exercises = (await changes(db)).days[day.id];
  return exercises ? { day: { ...day, exercises }, changed: true } : { day, changed: false };
}

/** Null goes back to the workout as written. */
export async function changeToday(db: LocalDb, dayId: string, exercises: PlannedExercise[] | null) {
  const { date, days } = await changes(db);
  const { [dayId]: _old, ...others } = days;
  await setSetting(db, NAME, { date, days: exercises ? { ...others, [dayId]: exercises } : others } satisfies Changes);
}
