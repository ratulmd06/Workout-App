import type { Day, Phase, Program } from "../data/programs";
import type { LocalDb } from "./db";
import { all, type Rec, save } from "./records";

/** A program someone put together from their own workouts. Private, like the rest of their log. */
/** `moved` holds every day in the order they were dragged into. Without it, `days` repeats `rounds` times. */
export interface OwnPhase { rounds: number; days: string[]; moved?: string[] }
/** The first phase is `rounds` and `days`; any others follow in `later`. */
export const GROUPS = ["Physique", "Performance", "Show Prep"];
export interface OwnProgram extends OwnPhase { name: string; level?: string; about?: string; /** One of GROUPS. Without it, the program is listed under Other. */ group?: string; later?: OwnPhase[] }
export const phasesOf = (p: OwnProgram): OwnPhase[] => [{ rounds: p.rounds, days: p.days, ...(p.moved ? { moved: p.moved } : {}) }, ...(p.later ?? [])];
export const REST = "rest";
const PREFIX = "program:";

export const ownPrograms = async (db: LocalDb) =>
  ((await db.records.where("id").startsWith(PREFIX).toArray()) as Rec<"setting">[]).filter((r) => !r.deleted).map((r) => ({ id: r.id, ...(r.data.value as OwnProgram) }));

/**
 * The workouts someone built themselves, by title. Those of a program and the
 * on-demand ones are ready-made: nothing in the app edits or deletes them.
 */
export async function looseRoutines(db: LocalDb) {
  // Both reads start at once. One after the other, the live list missed new workouts.
  const [mine, routines] = await Promise.all([ownPrograms(db), all(db, "routine")]);
  const programs = new Set(mine.map((p) => p.id)), used = new Set(mine.flatMap((p) => phasesOf(p).flatMap((x) => x.days)));
  return routines
    .filter(({ id, data }) => !data.onDemand && !used.has(id) && !(data.program && programs.has(data.program)))
    .sort((a, b) => a.data.title.localeCompare(b.data.title));
}
export const onDemandRoutines = async (db: LocalDb) =>
  (await all(db, "routine")).filter((r) => r.data.onDemand).sort((a, b) => a.data.onDemand!.order - b.data.onDemand!.order);

/** Whether a program or an on-demand workout needs an exercise, so it can't be deleted. */
export async function exerciseInUse(db: LocalDb, exerciseId: string) {
  const [routines, loose] = await Promise.all([all(db, "routine"), looseRoutines(db)]);
  const free = new Set(loose.map((r) => r.id));
  return routines.some((r) => !free.has(r.id) && r.data.exercises.some((e) => e.exerciseId === exerciseId));
}

export const saveProgram = (db: LocalDb, p: OwnProgram, id = `${PREFIX}${crypto.randomUUID()}`) =>
  save(db, "setting", { value: p }, null, id);

/** Fills in the workouts, for the next workout, the calendar and the totals. */
export function toProgram(id: string, own: OwnProgram, routines: Rec<"routine">[]): Program | null {
  const byId = new Map(routines.map((r) => [r.id, r.data]));
  const phases: Phase[] = [];
  for (const [source, { rounds, days, moved }] of phasesOf(own).entries()) {
    const known = (d: string) => d === REST || byId.has(d);
    const order = days.filter(known);
    const used: Day[] = [...new Set(order.filter((d) => d !== REST))].map((d) => ({ id: d, title: byId.get(d)!.title, exercises: byId.get(d)!.exercises }));
    if (!used.length) continue;
    const schedule = moved?.filter(known) ?? Array.from({ length: rounds }, () => order).flat();
    const first = (phases.at(-1)?.weeks[1] ?? 0) + 1;
    phases.push({ source, moved: Boolean(moved), name: `Phase ${phases.length + 1}`, weeks: [first, first + Math.ceil(schedule.length / 7) - 1], schedule, days: used });
  }
  return phases.length ? { id, name: own.name, level: own.level, about: own.about, phases } : null;
}

/** Keeps a new order for a phase, or goes back to the written one. */
export async function reorder(db: LocalDb, id: string, source: number, moved?: string[]) {
  const own = (await ownPrograms(db)).find((p) => p.id === id);
  if (!own) return;
  const [first, ...later] = phasesOf(own).map(({ rounds, days, moved: old }, i) => {
    const order = i === source ? moved : old;
    return { rounds, days, ...(order ? { moved: order } : {}) };
  });
  const { name, level, about, group } = own;
  await saveProgram(db, { name, ...(level ? { level } : {}), ...(about ? { about } : {}), ...(group ? { group } : {}), ...first, ...(later.length ? { later } : {}) }, id);
}
