import { type Day, type Level, LEVELS, type Phase, type Program } from "../data/programs";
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

export const saveProgram = (db: LocalDb, p: OwnProgram, id = `${PREFIX}${crypto.randomUUID()}`) =>
  save(db, "setting", { value: p }, null, id);

/** The same shape as a built-in program, so the next workout, calendar and totals all work. */
export function toProgram(id: string, own: OwnProgram, routines: Rec<"routine">[]): Program | null {
  const byId = new Map(routines.map((r) => [r.id, r.data]));
  const order = own.days.filter((d) => d === REST || byId.has(d));
  const days: Day[] = [...new Set(order.filter((d) => d !== REST))].map((d) => ({ id: d, title: byId.get(d)!.title, exercises: byId.get(d)!.exercises }));
  if (!days.length) return null;
  const phase: Phase = { name: "Phase 1", weeks: [1, own.rounds], focus: "", days };
  const forAll = <T,>(value: T) => Object.fromEntries(LEVELS.map((l) => [l, value])) as Record<Level, T>;
  return { id, name: own.name, style: "Physique", weeks: own.rounds, minutes: "", about: "", own: true, schedule: forAll(order), phases: forAll([phase]) };
}

/** Names of the programs that would lose a workout if this one were deleted. */
export const usedIn = async (db: LocalDb, routineId: string) =>
  (await ownPrograms(db)).filter((p) => p.days.includes(routineId)).map((p) => p.name);

/** Drops the program, along with anything it still has on the calendar. */
export async function removeProgram(db: LocalDb, id: string) {
  for (const p of await all(db, "planned")) if (p.data.programId === id && p.day! >= localDate()) await remove(db, p.id);
  await remove(db, id);
}
