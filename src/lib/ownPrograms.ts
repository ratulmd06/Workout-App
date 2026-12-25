import type { Day, Program } from "../data/programs";
import { localDate } from "./dates";
import type { LocalDb } from "./db";
import { all, type Rec, remove, save } from "./records";

/** A program someone put together from their own workouts. Private, like the rest of their log. */
export interface OwnProgram { name: string; rounds: number; days: string[] }
export const REST = "rest";
const PREFIX = "program:";

const isOwn = (r: Rec<"setting">) => r.id.startsWith(PREFIX);
export const ownPrograms = async (db: LocalDb) =>
  (await all(db, "setting")).filter(isOwn).map((r) => ({ id: r.id, ...(r.data.value as OwnProgram) }));

/** Workouts by title, without the ones that belong to another program that still exists. */
export async function looseRoutines(db: LocalDb, forProgram?: string) {
  // Both reads start at once. One after the other, the live list missed new workouts.
  const [mine, routines] = await Promise.all([ownPrograms(db), all(db, "routine")]);
  const programs = new Set(mine.map((p) => p.id));
  return routines
    .filter(({ data }) => !data.program || data.program === forProgram || !programs.has(data.program))
    .sort((a, b) => a.data.title.localeCompare(b.data.title));
}

export const saveProgram = (db: LocalDb, p: OwnProgram, id = `${PREFIX}${crypto.randomUUID()}`) =>
  save(db, "setting", { value: p }, null, id);

/** Fills in the workouts, for the next workout, the calendar and the totals. */
export function toProgram(id: string, own: OwnProgram, routines: Rec<"routine">[]): Program | null {
  const byId = new Map(routines.map((r) => [r.id, r.data]));
  const order = own.days.filter((d) => d === REST || byId.has(d));
  const days: Day[] = [...new Set(order.filter((d) => d !== REST))].map((d) => ({ id: d, title: byId.get(d)!.title, exercises: byId.get(d)!.exercises }));
  if (!days.length) return null;
  return { id, name: own.name, weeks: own.rounds, schedule: order, phases: [{ name: "Phase 1", weeks: [1, own.rounds], focus: "", days }] };
}

/** Names of the programs that would lose a workout if this one were deleted. */
export const usedIn = async (db: LocalDb, routineId: string) =>
  (await ownPrograms(db)).filter((p) => p.days.includes(routineId)).map((p) => p.name);

/** Drops the program, along with anything it still has on the calendar. */
export async function removeProgram(db: LocalDb, id: string) {
  for (const p of await all(db, "planned")) if (p.data.programId === id && p.day! >= localDate()) await remove(db, p.id);
  await remove(db, id);
}
